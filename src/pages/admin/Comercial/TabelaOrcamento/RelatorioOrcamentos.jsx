import React, { useEffect, useMemo, useState } from "react";
import { FiDownload, FiFilter, FiRefreshCw } from "react-icons/fi";
import * as XLSX from "xlsx";
import { supabase } from "../../../../services/supabase";

const money = valor =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(valor) || 0);

const formatarDataHora = iso => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const formatarData = iso => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("pt-BR");
};

const MESES_NOMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export default function RelatorioOrcamentos({
    listaOrcamentos = [],
    fasesCompletas = [],
    usuariosResponsaveis = [],
    statusLabel,
    statusValue
}) {
    const [carregando, setCarregando] = useState(false);
    const [linhasRelatorio, setLinhasRelatorio] = useState([]);
    const [colunasRespostasDinamicas, setColunasRespostasDinamicas] = useState([]);

    // Filtros de Período e Comparação
    const anoAtual = new Date().getFullYear();
    const mesAtual = String(new Date().getMonth() + 1).padStart(2, "0");

    const [tipoPeriodo, setTipoPeriodo] = useState("todos"); // "todos" | "dias" | "semanas" | "mes" | "ano"
    const [diasFiltro, setDiasFiltro] = useState(30);
    const [semanasFiltro, setSemanasFiltro] = useState(4);
    const [mesFiltro, setMesFiltro] = useState(`${anoAtual}-${mesAtual}`);
    const [anoFiltro, setAnoFiltro] = useState(String(anoAtual));
    const [faseFiltro, setFaseFiltro] = useState("");
    const [vendedorFiltro, setVendedorFiltro] = useState("");

    // Estados de Comparação
    const [mesCompA, setMesCompA] = useState(`${anoAtual}-${mesAtual}`);
    const [mesCompB, setMesCompB] = useState(
        `${anoAtual}-${String(Math.max(1, new Date().getMonth())).padStart(2, "0")}`
    );
    const [anoCompA, setAnoCompA] = useState(String(anoAtual));
    const [anoCompB, setAnoCompB] = useState(String(anoAtual - 1));

    const carregarDadosCompletos = async () => {
        setCarregando(true);
        try {
            const [resOrc, resVersoes, resHist, resUsers] = await Promise.all([
                supabase.from("orcamentos").select("*").order("created_at", { ascending: false }),
                supabase.from("orcamento_versoes").select("*").order("versao", { ascending: false }),
                supabase.from("orcamento_historico_fases").select("*").order("created_at", { ascending: true }),
                supabase.functions.invoke("admin-users", { body: { action: "list" } })
            ]);

            const orcs = resOrc.data || [];
            const versoes = resVersoes.data || [];
            const historicos = resHist.data || [];
            const todosUsuarios = Array.isArray(resUsers.data?.users) ? resUsers.data.users : usuariosResponsaveis;

            const mapaUsuarios = new Map(
                todosUsuarios.map(u => [String(u.id), u.nome || u.username || u.email || "Usuário"])
            );

            // Agrupa versões por orçamento (pega a última versão)
            const ultimaVersaoPorOrc = new Map();
            versoes.forEach(v => {
                const key = String(v.orcamento_id);
                if (!ultimaVersaoPorOrc.has(key)) {
                    ultimaVersaoPorOrc.set(key, v);
                }
            });

            // Agrupa históricos por orçamento
            const histPorOrc = new Map();
            historicos.forEach(h => {
                const key = String(h.orcamento_id);
                if (!histPorOrc.has(key)) histPorOrc.set(key, []);
                histPorOrc.get(key).push(h);
            });

            const conjuntoPerguntas = new Set();

            const dadosConsolidados = orcs.map(orc => {
                const idStr = String(orc.id);
                const vAtual = ultimaVersaoPorOrc.get(idStr) || {};
                const hList = histPorOrc.get(idStr) || [];
                const numVersao = Number(vAtual.versao || orc.versao_atual || 1);
                const ehV2OuMais = numVersao >= 2;
                const overAplicado = Boolean(vAtual.over_final_aplicado);

                // Cálculos exatos conforme regra do painel
                const valorMinimoAlme = Number(vAtual.valor_minimo_total || 0);
                const valorComRtArredondado = Number(vAtual.preco_final_total || 0);
                const somaPrecoFinalTodos = Number(vAtual.preco_final_todos_total || 0);

                // Se V2+ e Over aplicado, usa Soma de todos preço final de todos; senão usa Valor com RT arredondado
                const precoFinalExibicao =
                    ehV2OuMais && overAplicado && somaPrecoFinalTodos > 0
                        ? somaPrecoFinalTodos
                        : valorComRtArredondado;

                // RT (V1 usa valor_rt_total; V2+ calcula sobre o preço final exibido ou RT proporcional)
                const rtBase = Number(vAtual.valor_rt_total || 0);
                const rtFinal =
                    ehV2OuMais && overAplicado && somaPrecoFinalTodos > 0 && valorComRtArredondado > 0
                        ? rtBase * (somaPrecoFinalTodos / valorComRtArredondado)
                        : rtBase;

                // Over total = Preço final - Valor mínimo ALME - RT
                const overTotal = Math.max(0, precoFinalExibicao - valorMinimoAlme - rtFinal);

                // Primeira vez que entrou na fase "Ganhos"
                const entradaGanhos = hList.find(
                    h => statusValue(h.fase_destino) === "ganhos"
                );
                const primeiraDataGanhos = entradaGanhos
                    ? entradaGanhos.created_at
                    : statusValue(orc.status) === "ganhos"
                        ? orc.updated_at
                        : null;

                // Consolida todas as respostas preenchidas nas fases (última resposta de cada pergunta prevalece)
                const respostasMap = {};
                hList.forEach(h => {
                    if (h.dados_preenchidos && typeof h.dados_preenchidos === "object") {
                        Object.entries(h.dados_preenchidos).forEach(([pergunta, resposta]) => {
                            const pergLimpa = String(pergunta).trim();
                            const respLimpa = String(resposta ?? "").trim();
                            if (pergLimpa && respLimpa && respLimpa !== "—") {
                                const chaveColuna = `${h.fase_destino} — ${pergLimpa}`;
                                conjuntoPerguntas.add(chaveColuna);
                                respostasMap[chaveColuna] = respLimpa;
                            }
                        });
                    }
                });

                const resumoLista = listaOrcamentos.find(l => String(l.id) === idStr);

                return {
                    id: orc.id,
                    codigo: orc.codigo || "—",
                    nome: orc.nome || "Sem nome",
                    cliente: orc.cliente || "—",
                    cidade: orc.cidade || "—",
                    bairro: orc.bairro || "—",
                    temperatura: orc.temperatura || "—",
                    status: statusValue(orc.status),
                    faseTitulo: statusLabel(orc.status),
                    versao: numVersao,
                    created_at: orc.created_at,
                    updated_at: orc.updated_at,
                    criadorNome: mapaUsuarios.get(String(orc.created_by)) || "Sistema",
                    vendedorId: String(orc.vendedor_responsavel_id || ""),
                    vendedorNome:
                        resumoLista?.vendedor_responsavel_nome ||
                        mapaUsuarios.get(String(orc.vendedor_responsavel_id)) ||
                        "—",
                    valorMinimoAlme,
                    valorComRtArredondado,
                    rtFinal,
                    overTotal,
                    precoFinalExibicao,
                    primeiraDataGanhos,
                    respostasMap
                };
            });

            setColunasRespostasDinamicas(Array.from(conjuntoPerguntas));
            setLinhasRelatorio(dadosConsolidados);
        } catch (err) {
            console.error("Erro ao carregar relatório de orçamentos:", err);
        } finally {
            setCarregando(false);
        }
    };

    useEffect(() => {
        carregarDadosCompletos();
    }, []);
    const linhasFiltradas = useMemo(() => {
        const agora = new Date();
        return linhasRelatorio.filter(item => {
            if (faseFiltro && item.status !== faseFiltro) return false;
            if (vendedorFiltro && item.vendedorId !== vendedorFiltro) return false;

            if (tipoPeriodo !== "todos" && item.created_at) {
                const dataItem = new Date(item.created_at);
                if (tipoPeriodo === "dias") {
                    const limite = new Date();
                    limite.setDate(agora.getDate() - Number(diasFiltro || 1));
                    if (dataItem < limite) return false;
                } else if (tipoPeriodo === "semanas") {
                    const limite = new Date();
                    limite.setDate(agora.getDate() - Number(semanasFiltro || 1) * 7);
                    if (dataItem < limite) return false;
                } else if (tipoPeriodo === "mes") {
                    const ym = `${dataItem.getFullYear()}-${String(dataItem.getMonth() + 1).padStart(2, "0")}`;
                    if (ym !== mesFiltro) return false;
                } else if (tipoPeriodo === "ano") {
                    if (String(dataItem.getFullYear()) !== anoFiltro) return false;
                }
            }
            return true;
        });
    }, [linhasRelatorio, faseFiltro, vendedorFiltro, tipoPeriodo, diasFiltro, semanasFiltro, mesFiltro, anoFiltro]);

    const paraDataExcel = iso => {
        if (!iso) return "";
        const d = new Date(iso);
        return Number.isNaN(d.getTime()) ? "" : d;
    };

    const exportarExcel = () => {
        const rowsExcel = linhasFiltradas.map(row => {
            const base = {
                "Código": row.codigo,
                "Nome do Orçamento": row.nome,
                "Cliente": row.cliente,
                "Fase Atual": row.faseTitulo,
                "Versão": `V${row.versao}`,
                "Data de Criação": paraDataExcel(row.created_at),
                "Criador": row.criadorNome,
                "Vendedor Responsável": row.vendedorNome,
                "Valor Mínimo Proposta ALME": row.valorMinimoAlme,
                "Valor com RT Arredondado": row.valorComRtArredondado,
                "RT / Soma RT Final": row.rtFinal,
                "Over Total": row.overTotal,
                "Preço Final / Soma Preço Final": row.precoFinalExibicao,
                "1ª Entrada em Ganhos": paraDataExcel(row.primeiraDataGanhos),
                "Última Atualização": paraDataExcel(row.updated_at)
            };

            colunasRespostasDinamicas.forEach(col => {
                base[col] = row.respostasMap[col] || "—";
            });

            return base;
        });

        const ws = XLSX.utils.json_to_sheet(rowsExcel, { cellDates: true });

        // Formata as células de data para o Excel exibir dd/mm/aaaa hh:mm e agrupar por Ano > Mês > Dia
        const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
       const colunasData = new Array(5, 13, 14);
// Índices F (Criação), N (1ª Ganhos), O (Última Atualização)
        for (let r = 1; r <= range.e.r; r++) {
            colunasData.forEach(c => {
                const cellRef = XLSX.utils.encode_cell({ r, c });
                if (ws[cellRef] && ws[cellRef].t === "d") {
                    ws[cellRef].z = "dd/mm/yyyy hh:mm";
                }
            });
        }

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Relatório Orçamentos");
        XLSX.writeFile(wb, `Relatorio_Orcamentos_${new Date().toISOString().slice(0, 10)}.xlsx`, {
            cellDates: true
        });
    };


    // Métricas e Agregações para os Dashboards
    const analytics = useMemo(() => {
        const total = linhasFiltradas.length;
        const ganhos = linhasFiltradas.filter(i => i.status === "ganhos");
        const perdidos = linhasFiltradas.filter(i => i.status === "perdidos");
        const ativos = linhasFiltradas.filter(i => i.status !== "ganhos" && i.status !== "perdidos");

        const receitaGanha = ganhos.reduce((acc, i) => acc + i.precoFinalExibicao, 0);
        const pipelineAtivo = ativos.reduce((acc, i) => acc + i.precoFinalExibicao, 0);
        const ticketMedioGanho = ganhos.length ? receitaGanha / ganhos.length : 0;
        const taxaConversao =
            ganhos.length + perdidos.length > 0
                ? (ganhos.length / (ganhos.length + perdidos.length)) * 100
                : 0;

        // 1. Pizza: Distribuição por Fase
        const coresPizza = ["#4B2108", "#D48821", "#2563EB", "#059669", "#7C3AED", "#DB2777", "#EA580C", "#16A34A", "#DC2626"];
        const porFase = fasesCompletas
            .map((f, idx) => {
                const items = linhasFiltradas.filter(i => i.status === f.status);
                return {
                    titulo: f.titulo,
                    qtd: items.length,
                    valor: items.reduce((s, x) => s + x.precoFinalExibicao, 0),
                    cor: coresPizza[idx % coresPizza.length]
                };
            })
            .filter(f => f.qtd > 0);

        // 2. Colunas: Desempenho por Vendedor
        const mapaVend = new Map();
        linhasFiltradas.forEach(i => {
            const v = i.vendedorNome || "Sem vendedor";
            if (!mapaVend.has(v)) mapaVend.set(v, { nome: v, total: 0, ganhos: 0, valorGanho: 0 });
            const obj = mapaVend.get(v);
            obj.total += 1;
            if (i.status === "ganhos") {
                obj.ganhos += 1;
                obj.valorGanho += i.precoFinalExibicao;
            }
        });
        const porVendedor = Array.from(mapaVend.values()).sort((a, b) => b.valorGanho - a.valorGanho);

        // 3. Linha: Evolução Mensal no Ano Selecionado
        const evolucaoMensal = MESES_NOMES.map((mesNome, idx) => {
            const itensMes = linhasRelatorio.filter(i => {
                if (!i.created_at) return false;
                const d = new Date(i.created_at);
                return String(d.getFullYear()) === anoFiltro && d.getMonth() === idx;
            });
            const ganhosMes = itensMes.filter(i => i.status === "ganhos");
            return {
                mes: mesNome,
                criados: itensMes.length,
                valorGanho: ganhosMes.reduce((s, x) => s + x.precoFinalExibicao, 0)
            };
        });

        // 4. Motivos de Perda (Pizza / Ranking)
        const mapaPerdas = new Map();
        perdidos.forEach(p => {
            const raw = p.respostasMap["Perdidos — Motivo da perda"] || "Não informado";
            raw.split(",").map(s => s.trim()).filter(Boolean).forEach(m => {
                mapaPerdas.set(m, (mapaPerdas.get(m) || 0) + 1);
            });
        });
        const motivosPerda = Array.from(mapaPerdas.entries())
            .map(([motivo, qtd]) => ({ motivo, qtd }))
            .sort((a, b) => b.qtd - a.qtd);

        // 5. Comparativo Mensal (Mês A vs Mês B)
        const calcResumoMes = ym => {
            const itens = linhasRelatorio.filter(i => {
                if (!i.created_at) return false;
                const d = new Date(i.created_at);
                return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` === ym;
            });
            const g = itens.filter(i => i.status === "ganhos");
            return {
                qtd: itens.length,
                ganhos: g.length,
                valorGanho: g.reduce((s, x) => s + x.precoFinalExibicao, 0),
                valorTotal: itens.reduce((s, x) => s + x.precoFinalExibicao, 0)
            };
        };

        // 6. Comparativo Anual (Ano A vs Ano B)
        const calcResumoAno = ano => {
            const itens = linhasRelatorio.filter(
                i => i.created_at && String(new Date(i.created_at).getFullYear()) === ano
            );
            const g = itens.filter(i => i.status === "ganhos");
            return {
                qtd: itens.length,
                ganhos: g.length,
                valorGanho: g.reduce((s, x) => s + x.precoFinalExibicao, 0),
                valorTotal: itens.reduce((s, x) => s + x.precoFinalExibicao, 0)
            };
        };

        return {
            total,
            ganhosCount: ganhos.length,
            perdidosCount: perdidos.length,
            receitaGanha,
            pipelineAtivo,
            ticketMedioGanho,
            taxaConversao,
            porFase,
            porVendedor,
            evolucaoMensal,
            motivosPerda,
            compMesA: calcResumoMes(mesCompA),
            compMesB: calcResumoMes(mesCompB),
            compAnoA: calcResumoAno(anoCompA),
            compAnoB: calcResumoAno(anoCompB)
        };
    }, [linhasFiltradas, linhasRelatorio, fasesCompletas, anoFiltro, mesCompA, mesCompB, anoCompA, anoCompB]);
    // Gera gradiente conic-gradient para o gráfico de Pizza
    const estiloPizzaFases = useMemo(() => {
        const totalQtd = analytics.porFase.reduce((s, f) => s + f.qtd, 0);
        if (!totalQtd) return { background: "#e5e7eb" };
        let acumulado = 0;
        const fatias = analytics.porFase.map(f => {
            const inicio = (acumulado / totalQtd) * 100;
            acumulado += f.qtd;
            const fim = (acumulado / totalQtd) * 100;
            return `${f.cor} ${inicio.toFixed(1)}% ${fim.toFixed(1)}%`;
        });
        return { background: `conic-gradient(${fatias.join(", ")})` };
    }, [analytics.porFase]);

    const maxValorMensal = Math.max(1, ...analytics.evolucaoMensal.map(m => m.valorGanho));
    const maxValorVendedor = Math.max(1, ...analytics.porVendedor.map(v => v.valorGanho));

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            {/* BARRA DE FILTROS + EXPORTAÇÃO EXCEL */}
            <section className="orcamento-lista-card">
                <div className="orcamento-lista-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                        <span>INTELIGÊNCIA COMERCIAL</span>
                        <h2>Relatório Geral & Dashboards</h2>
                    </div>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                        <button type="button" className="orcamento-lista-refresh" onClick={carregarDadosCompletos} disabled={carregando}>
                            <FiRefreshCw /> {carregando ? "Atualizando..." : "Atualizar dados"}
                        </button>
                        <button type="button" className="orcamento-salvar" onClick={exportarExcel} disabled={linhasFiltradas.length === 0}>
                            <FiDownload /> Exportar Excel (.xlsx)
                        </button>
                    </div>
                </div>

                {/* FILTROS DE PERÍODO */}
                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "flex-end", padding: "14px", background: "#faf7f2", borderRadius: "10px", border: "1px solid #e7ded6", marginBottom: "18px" }}>
                    <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#765c4a", marginBottom: "4px" }}>
                            <FiFilter /> Período
                        </label>
                        <select value={tipoPeriodo} onChange={e => setTipoPeriodo(e.target.value)} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }}>
                            <option value="todos">Todo o período</option>
                            <option value="dias">Últimos X dias</option>
                            <option value="semanas">Últimas X semanas</option>
                            <option value="mes">Por Mês específico</option>
                            <option value="ano">Por Ano específico</option>
                        </select>
                    </div>

                    {tipoPeriodo === "dias" && (
                        <div>
                            <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#765c4a", marginBottom: "4px" }}>Dias</label>
                            <input type="number" min="1" max="365" value={diasFiltro} onChange={e => setDiasFiltro(e.target.value)} style={{ width: "90px", padding: "8px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
                        </div>
                    )}

                    {tipoPeriodo === "semanas" && (
                        <div>
                            <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#765c4a", marginBottom: "4px" }}>Semanas</label>
                            <input type="number" min="1" max="52" value={semanasFiltro} onChange={e => setSemanasFiltro(e.target.value)} style={{ width: "90px", padding: "8px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
                        </div>
                    )}

                    {tipoPeriodo === "mes" && (
                        <div>
                            <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#765c4a", marginBottom: "4px" }}>Mês</label>
                            <input type="month" value={mesFiltro} onChange={e => setMesFiltro(e.target.value)} style={{ padding: "7px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
                        </div>
                    )}

                    {(tipoPeriodo === "ano" || tipoPeriodo === "todos") && (
                        <div>
                            <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#765c4a", marginBottom: "4px" }}>Ano (Evolução / Filtro)</label>
                            <input type="number" min="2020" max="2035" value={anoFiltro} onChange={e => setAnoFiltro(e.target.value)} style={{ width: "100px", padding: "8px", borderRadius: "6px", border: "1px solid #d1d5db" }} />
                        </div>
                    )}

                    <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#765c4a", marginBottom: "4px" }}>Fase</label>
                        <select value={faseFiltro} onChange={e => setFaseFiltro(e.target.value)} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }}>
                            <option value="">Todas as fases</option>
                            {fasesCompletas.map(f => <option key={f.status} value={f.status}>{f.titulo}</option>)}
                        </select>
                    </div>

                    <div>
                        <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#765c4a", marginBottom: "4px" }}>Vendedor</label>
                        <select value={vendedorFiltro} onChange={e => setVendedorFiltro(e.target.value)} style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db" }}>
                            <option value="">Todos os vendedores</option>
                            {usuariosResponsaveis.map(u => <option key={u.id} value={String(u.id)}>{u.nome || u.username || u.email}</option>)}
                        </select>
                    </div>
                </div>

                {/* PLANILHA CONSOLIDADA */}
                <div style={{ overflowX: "auto", border: "1px solid #e7ded6", borderRadius: "10px", maxHeight: "480px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", minWidth: "1500px" }}>
                        <thead style={{ position: "sticky", top: 0, background: "#4b2108", color: "#fff", zIndex: 2 }}>
                            <tr>
                                <th style={{ padding: "10px", textAlign: "left" }}>Nome do orçamento</th>
                                <th style={{ padding: "10px", textAlign: "left" }}>Fase atual</th>
                                <th style={{ padding: "10px", textAlign: "left" }}>Data criação</th>
                                <th style={{ padding: "10px", textAlign: "left" }}>Criador</th>
                                <th style={{ padding: "10px", textAlign: "left" }}>Vendedor resp.</th>
                                <th style={{ padding: "10px", textAlign: "right" }}>Valor mín. ALME</th>
                                <th style={{ padding: "10px", textAlign: "right" }}>Valor c/ RT arred.</th>
                                <th style={{ padding: "10px", textAlign: "right" }}>RT (V2+ RT Final)</th>
                                <th style={{ padding: "10px", textAlign: "right" }}>Over total</th>
                                <th style={{ padding: "10px", textAlign: "right" }}>Preço final (V2+ Todos)</th>
                                <th style={{ padding: "10px", textAlign: "left" }}>1ª vez em Ganhos</th>
                                <th style={{ padding: "10px", textAlign: "left" }}>Última atualização</th>
                                {colunasRespostasDinamicas.map(col => (
                                    <th key={col} style={{ padding: "10px", textAlign: "left", background: "#633012" }}>{col}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {linhasFiltradas.length === 0 ? (
                                <tr>
                                    <td colSpan={12 + colunasRespostasDinamicas.length} style={{ padding: "24px", textAlign: "center", color: "#766a61" }}>
                                        Nenhum orçamento encontrado para os filtros selecionados.
                                    </td>
                                </tr>
                            ) : (
                                linhasFiltradas.map((row, idx) => (
                                    <tr key={row.id} style={{ background: idx % 2 === 0 ? "#fff" : "#faf7f2", borderBottom: "1px solid #eee" }}>
                                        <td style={{ padding: "9px 10px", fontWeight: 700, color: "#2f2118" }}>
                                            {row.nome} <span style={{ color: "#9ca3af", fontWeight: 400 }}>(V{row.versao})</span>
                                        </td>
                                        <td style={{ padding: "9px 10px" }}>
                                            <span style={{ padding: "3px 8px", borderRadius: "999px", background: "#f3e5d2", color: "#4b2108", fontWeight: 700, fontSize: "11px" }}>
                                                {row.faseTitulo}
                                            </span>
                                                                                    </td>
                                        <td style={{ padding: "9px 10px" }}>{formatarDataHora(row.created_at)}</td>
                                        <td style={{ padding: "9px 10px" }}>{row.criadorNome}</td>
                                        <td style={{ padding: "9px 10px" }}>{row.vendedorNome}</td>
                                        <td style={{ padding: "9px 10px", textAlign: "right" }}>{money(row.valorMinimoAlme)}</td>
                                        <td style={{ padding: "9px 10px", textAlign: "right" }}>{money(row.valorComRtArredondado)}</td>
                                        <td style={{ padding: "9px 10px", textAlign: "right" }}>{money(row.rtFinal)}</td>
                                        <td style={{ padding: "9px 10px", textAlign: "right" }}>{money(row.overTotal)}</td>
                                        <td style={{ padding: "9px 10px", textAlign: "right", fontWeight: 700, color: "#166534" }}>{money(row.precoFinalExibicao)}</td>
                                        <td style={{ padding: "9px 10px" }}>{formatarDataHora(row.primeiraDataGanhos)}</td>
                                        <td style={{ padding: "9px 10px" }}>{formatarDataHora(row.updated_at)}</td>
                                        {colunasRespostasDinamicas.map(col => (
                                            <td key={col} style={{ padding: "9px 10px" }}>{row.respostasMap[col] || "—"}</td>
                                        ))}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* KPIs RESUMO */}
            <div className="orcamento-lista-resumo-grid">
                <div className="orcamento-lista-resumo-card">
                    <span>Receita Fechada (Ganhos)</span>
                    <strong style={{ color: "#166534" }}>{money(analytics.receitaGanha)}</strong>
                </div>
                <div className="orcamento-lista-resumo-card">
                    <span>Pipeline em Negociação</span>
                    <strong>{money(analytics.pipelineAtivo)}</strong>
                </div>
                <div className="orcamento-lista-resumo-card">
                    <span>Ticket Médio (Ganhos)</span>
                    <strong>{money(analytics.ticketMedioGanho)}</strong>
                </div>
                <div className="orcamento-lista-resumo-card">
                    <span>Taxa de Conversão</span>
                    <strong>{analytics.taxaConversao.toFixed(1)}%</strong>
                </div>
                <div className="orcamento-lista-resumo-card">
                    <span>Ganhos / Perdidos</span>
                    <strong>{analytics.ganhosCount} / {analytics.perdidosCount}</strong>
                </div>
            </div>
                       {/* DASHBOARDS VISUAIS */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: "20px" }}>
                               {/* 1. GRÁFICO DE PIZZA: DISTRIBUIÇÃO POR FASE */}
                <section className="orcamento-lista-card" style={{ padding: "20px 24px" }}>
                    <div className="orcamento-lista-card-header" style={{ marginBottom: "12px" }}>
                        <div>
                            <span>FUNIL</span>
                            <h3>Distribuição por Fase (Pizza)</h3>
                            <p style={{ fontSize: "11px", color: "#766a61", marginTop: "4px", lineHeight: 1.4 }}>
                                <strong>Parâmetros:</strong> Fatias proporcionais à <strong>quantidade de orçamentos</strong> em cada fase dentro do filtro atual; valores somam o <strong>Preço Final da última versão</strong> (V2+ com Over ou V1 com RT arredondado).
                            </p>
                        </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "28px", flexWrap: "wrap", padding: "8px 4px" }}>
                        <div style={{ width: "160px", height: "160px", borderRadius: "50%", flexShrink: 0, boxShadow: "0 4px 12px rgba(0,0,0,0.08)", ...estiloPizzaFases }} />
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1, minWidth: "210px" }}>
                            {analytics.porFase.map(f => (
                                <div key={f.titulo} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", gap: "10px" }}>
                                    <span style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                                        <i style={{ width: "10px", height: "10px", borderRadius: "2px", background: f.cor, display: "inline-block", flexShrink: 0 }} />
                                        {f.titulo} ({f.qtd})
                                    </span>
                                    <strong style={{ whiteSpace: "nowrap" }}>{money(f.valor)}</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>


                               {/* 2. GRÁFICO DE COLUNAS: RECEITA POR VENDEDOR */}
                <section className="orcamento-lista-card" style={{ padding: "20px 24px" }}>
                    <div className="orcamento-lista-card-header" style={{ marginBottom: "14px" }}>
                        <div>
                            <span>EQUIPE</span>
                            <h3>Vendas Ganhas por Vendedor</h3>
                            <p style={{ fontSize: "11px", color: "#766a61", marginTop: "4px", lineHeight: 1.4 }}>
                                <strong>Parâmetros:</strong> Agrupado pelo <strong>Vendedor Responsável</strong>. Considera apenas orçamentos na fase <strong>"Ganhos"</strong> para o valor financeiro e exibe a taxa de conversão individual (Ganhos / Total atribuído).
                            </p>
                        </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "6px 4px" }}>
                        {analytics.porVendedor.map(v => (
                            <div key={v.nome}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", marginBottom: "6px", gap: "12px" }}>
                                    <strong>{v.nome} ({v.ganhos}/{v.total} ganhos)</strong>
                                    <span style={{ whiteSpace: "nowrap", fontWeight: 700, color: "#4b2108" }}>{money(v.valorGanho)}</span>
                                </div>
                                <div style={{ height: "12px", background: "#f3e5d2", borderRadius: "6px", overflow: "hidden" }}>
                                    <div
                                        style={{
                                            width: `${Math.max(4, (v.valorGanho / maxValorVendedor) * 100)}%`,
                                            height: "100%",
                                            background: "linear-gradient(90deg, #4b2108 0%, #7f4d16 100%)",
                                            borderRadius: "6px",
                                            transition: "width 0.3s ease"
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </section>


                {/* 3. GRÁFICO DE COLUNAS VERTICAIS: EVOLUÇÃO MENSAL NO ANO */}
                <section className="orcamento-lista-card" style={{ gridColumn: "1 / -1" }}>
                    <div className="orcamento-lista-card-header">
                        <div>
                            <span>TENDÊNCIA ANUAL ({anoFiltro})</span>
                            <h3>Evolução Mensal de Receita Ganha & Volume Criado</h3>
                            <p style={{ fontSize: "11px", color: "#766a61", marginTop: "4px" }}>
                                <strong>Parâmetros:</strong> Agrupado pelo <strong>mês da Data de Criação</strong> no ano <strong>{anoFiltro}</strong>. As barras representam a soma do <strong>Preço Final dos orçamentos em "Ganhos"</strong> criados em cada mês; o topo indica o total de orçamentos criados.
                            </p>
                        </div>
                    </div>
                    <div style={{ overflowX: "auto" }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(56px, 1fr))", gap: "8px", alignItems: "end", height: "205px", paddingTop: "20px" }}>
                            {analytics.evolucaoMensal.map(m => (
                                <div key={m.mes} style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end", gap: "4px" }}>
                                    <small style={{ fontSize: "10px", color: "#765c4a", fontWeight: 700 }}>{m.criados} orç.</small>
                                    <div
                                        title={`${m.mes}/${anoFiltro}: ${money(m.valorGanho)} em Ganhos (${m.criados} criados)`}
                                        style={{
                                            width: "100%",
                                            maxWidth: "34px",
                                            height: `${Math.max(6, (m.valorGanho / maxValorMensal) * 125)}px`,
                                            background: "linear-gradient(180deg, #d48821 0%, #4b2108 100%)",
                                            borderRadius: "6px 6px 0 0"
                                        }}
                                    />
                                    <strong style={{ fontSize: "11px" }}>{m.mes}</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
                {/* 4. MOTIVOS DE PERDA */}
                <section className="orcamento-lista-card">
                    <div className="orcamento-lista-card-header">
                        <div>
                            <span>DIAGNÓSTICO</span>
                            <h3>Principais Motivos de Perda</h3>
                            <p style={{ fontSize: "11px", color: "#766a61", marginTop: "4px" }}>
                                <strong>Parâmetros:</strong> Considera exclusivamente orçamentos na fase <strong>"Perdidos"</strong> dentro do período filtrado, contabilizando cada opção marcada no formulário de perda.
                            </p>
                        </div>
                    </div>
                    {analytics.motivosPerda.length === 0 ? (
                        <p style={{ fontSize: "13px", color: "#766a61" }}>Nenhuma perda registrada no filtro atual.</p>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {analytics.motivosPerda.map(mp => (
                                <div key={mp.motivo} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", background: "#fef2f2", borderRadius: "6px", fontSize: "12px", gap: "8px" }}>
                                    <span>{mp.motivo}</span>
                                    <strong style={{ color: "#dc2626" }}>{mp.qtd}</strong>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                               {/* 5. COMPARATIVO MENSAL E ANUAL */}
                <section className="orcamento-lista-card" style={{ padding: "20px 24px" }}>
                    <div className="orcamento-lista-card-header" style={{ marginBottom: "16px" }}>
                        <div>
                            <span>COMPARATIVOS</span>
                            <h3>Comparação Mensal e Anual</h3>
                            <p style={{ fontSize: "11px", color: "#766a61", marginTop: "4px", lineHeight: 1.4 }}>
                                <strong>Parâmetros:</strong> Compara dois períodos independentes pela <strong>Data de Criação</strong> do orçamento, exibindo total criado, quantidade em <strong>"Ganhos"</strong> e receita fechada.
                            </p>
                        </div>
                    </div>

                    {/* Comparativo Mensal */}
                    <div style={{ marginBottom: "20px", padding: "14px 16px", background: "#fcfaf8", borderRadius: "10px", border: "1px solid #e7ded6" }}>
                        <strong style={{ display: "block", fontSize: "12px", color: "#4b2108", marginBottom: "10px" }}>
                            Comparação Mensal
                        </strong>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "10px", alignItems: "center", marginBottom: "12px" }}>
                            <input
                                type="month"
                                value={mesCompA}
                                onChange={e => setMesCompA(e.target.value)}
                                style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "12px", background: "#fff" }}
                            />
                            <span style={{ fontSize: "12px", fontWeight: 700, color: "#766a61", padding: "0 2px" }}>vs</span>
                            <input
                                type="month"
                                value={mesCompB}
                                onChange={e => setMesCompB(e.target.value)}
                                style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "12px", background: "#fff" }}
                            />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "12px" }}>
                            <div style={{ padding: "12px 14px", background: "#ffffff", borderRadius: "8px", border: "1px solid #e7ded6" }}>
                                <strong style={{ display: "block", marginBottom: "6px", color: "#4b2108" }}>{mesCompA}</strong>
                                <div style={{ marginBottom: "4px" }}>Criados: <strong>{analytics.compMesA.qtd}</strong> | Ganhos: <strong>{analytics.compMesA.ganhos}</strong></div>
                                <div style={{ color: "#166534", fontWeight: 700, fontSize: "13px" }}>{money(analytics.compMesA.valorGanho)}</div>
                            </div>
                            <div style={{ padding: "12px 14px", background: "#ffffff", borderRadius: "8px", border: "1px solid #e7ded6" }}>
                                <strong style={{ display: "block", marginBottom: "6px", color: "#4b2108" }}>{mesCompB}</strong>
                                <div style={{ marginBottom: "4px" }}>Criados: <strong>{analytics.compMesB.qtd}</strong> | Ganhos: <strong>{analytics.compMesB.ganhos}</strong></div>
                                <div style={{ color: "#166534", fontWeight: 700, fontSize: "13px" }}>{money(analytics.compMesB.valorGanho)}</div>
                            </div>
                        </div>
                    </div>

                    {/* Comparativo Anual */}
                    <div style={{ padding: "14px 16px", background: "#fcfaf8", borderRadius: "10px", border: "1px solid #e7ded6" }}>
                        <strong style={{ display: "block", fontSize: "12px", color: "#4b2108", marginBottom: "10px" }}>
                            Comparação Anual
                        </strong>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "10px", alignItems: "center", marginBottom: "12px" }}>
                            <input
                                type="number"
                                min="2020"
                                max="2035"
                                value={anoCompA}
                                onChange={e => setAnoCompA(e.target.value)}
                                style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "12px", background: "#fff" }}
                            />
                            <span style={{ fontSize: "12px", fontWeight: 700, color: "#766a61", padding: "0 2px" }}>vs</span>
                            <input
                                type="number"
                                min="2020"
                                max="2035"
                                value={anoCompB}
                                onChange={e => setAnoCompB(e.target.value)}
                                style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "12px", background: "#fff" }}
                            />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "12px" }}>
                            <div style={{ padding: "12px 14px", background: "#ffffff", borderRadius: "8px", border: "1px solid #e7ded6" }}>
                                <strong style={{ display: "block", marginBottom: "6px", color: "#4b2108" }}>Ano {anoCompA}</strong>
                                <div style={{ marginBottom: "4px" }}>Criados: <strong>{analytics.compAnoA.qtd}</strong> | Ganhos: <strong>{analytics.compAnoA.ganhos}</strong></div>
                                <div style={{ color: "#166534", fontWeight: 700, fontSize: "13px" }}>{money(analytics.compAnoA.valorGanho)}</div>
                            </div>
                            <div style={{ padding: "12px 14px", background: "#ffffff", borderRadius: "8px", border: "1px solid #e7ded6" }}>
                                <strong style={{ display: "block", marginBottom: "6px", color: "#4b2108" }}>Ano {anoCompB}</strong>
                                <div style={{ marginBottom: "4px" }}>Criados: <strong>{analytics.compAnoB.qtd}</strong> | Ganhos: <strong>{analytics.compAnoB.ganhos}</strong></div>
                                <div style={{ color: "#166534", fontWeight: 700, fontSize: "13px" }}>{money(analytics.compAnoB.valorGanho)}</div>
                            </div>
                        </div>
                    </div>
                </section>

            </div>
        </div>
    );
}
