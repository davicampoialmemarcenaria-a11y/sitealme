import {
    useEffect,
    useMemo,
    useState
} from "react";

import {
    FiPlus,
    FiEdit2,
    FiTrash2,
    FiX,
    FiRefreshCw,
    FiArrowLeft,
    FiSearch,
    FiFilter,
    FiCheck,
    FiRotateCcw,
    FiGrid,
    FiList
} from "react-icons/fi";

import {
    useNavigate
} from "react-router-dom";

import {
    supabase
} from "../../../../services/supabase";

import "./Obras.scss";


/*
=====================================================
FORMULÁRIO INICIAL
=====================================================
*/

const FORM_INICIAL = {

    nome: "",

    endereco: "",

    cliente_nome: "",

    arquiteto_empresa: "",

    data_inicio_esperada: "",

    valor: "",

    rdo_nome: "",

    marceneiro_nome: "",

    projetista_nome: "",

    dias_finalizacao_esperado: "",

    fase: "Preparação",

    // Dados financeiros preenchidos somente pela tela Obras.
    teto_custo: "",
    meta_custo: "",
    valor_contrato: "",
    comissao_bonificacao_taxa: "",
    valor_destinado_producao: "",
    expectativa_ganho_marceneiro: "",
    outros: ""

};

const CAMPOS_FINANCEIROS_OBRA = [
    "teto_custo",
    "meta_custo",
    "valor_contrato",
    "comissao_bonificacao_taxa",
    "valor_destinado_producao",
    "expectativa_ganho_marceneiro",
    "outros"
];

function valorFinanceiroParaFormulario(valor) {
    return valor === null || valor === undefined ? "" : String(valor);
}


/*
=====================================================
CHAVE DO RASCUNHO
=====================================================
*/

const STORAGE_KEY =
    "alme_obras_rascunho";


/*
=====================================================
ROLES DOS RESPONSÁVEIS
=====================================================
*/

const ROLE_RDO = 3;

const ROLE_MARCENEIRO = 5;

const ROLE_PROJETISTA = 3;

/*
=====================================================
FASES DO KANBAN DE OBRAS
=====================================================
*/

const FASES_OBRA = [
    "Preparação",
    "Andamento",
    "Finalizado",
    "Cancelado"
];

/*
=====================================================
COMPONENTE
=====================================================
*/

export default function Obras() {

    const navigate =
        useNavigate();


    /*
    =================================================
    OBRAS ATIVAS
    =================================================
    */

    const [
        obras,
        setObras
    ] = useState([]);


    /*
    =================================================
    OBRAS CONCLUÍDAS
    =================================================
    */

    const [
        obrasConcluidas,
        setObrasConcluidas
    ] = useState([]);


    /*
    =================================================
    USUÁRIOS
    =================================================
    */

    const [
        usuarios,
        setUsuarios
    ] = useState([]);

/*
=====================================================
ORÇAMENTOS APROVADOS
=====================================================
*/

const [
    orcamentosAprovados,
    setOrcamentosAprovados
] = useState([]);


const [
    loadingOrcamentosAprovados,
    setLoadingOrcamentosAprovados
] = useState(false);


const [
    orcamentoSelecionadoId,
    setOrcamentoSelecionadoId
] = useState("");

const [
    buscaOrcamento,
    setBuscaOrcamento
] = useState("");

/* Registros financeiros vinculados a cada obra pelo ID da obra. */
const [
    informacoesFinanceirasPorObra,
    setInformacoesFinanceirasPorObra
] = useState({});

    /*
    =================================================
    USUÁRIO ATUAL
    =================================================
    */

    const [
        usuarioAtual,
        setUsuarioAtual
    ] = useState(null);


    /*
    =================================================
    ABA ATUAL
    =================================================
    */

    const [
        aba,
        setAba
    ] = useState("ativas");


    /*
    =================================================
    LOADING
    =================================================
    */

    const [
        loading,
        setLoading
    ] = useState(true);


    const [
        loadingConcluidas,
        setLoadingConcluidas
    ] = useState(false);


    const [
        loadingUsuarios,
        setLoadingUsuarios
    ] = useState(true);


    /*
    =================================================
    SALVAMENTO
    =================================================
    */

    const [
        salvando,
        setSalvando
    ] = useState(false);


    const [
        concluindo,
        setConcluindo
    ] = useState(false);


    const [
        desconcluindo,
        setDesconcluindo
    ] = useState(false);

/*
=====================================================
VISUALIZAÇÃO DO KANBAN
=====================================================
*/

const [
    visualizacaoObras,
    setVisualizacaoObras
] = useState("kanban");


/*
=====================================================
ARRASTAR CARTÕES
=====================================================
*/

const [
    obraArrastadaId,
    setObraArrastadaId
] = useState(null);

const [
    colunaFaseHover,
    setColunaFaseHover
] = useState(null);

const [
    faseAtualizandoId,
    setFaseAtualizandoId
] = useState(null);

const [
    mensagemKanban,
    setMensagemKanban
] = useState(null);
    /*
    =================================================
    MODAIS
    =================================================
    */

    const [
        modal,
        setModal
    ] = useState(false);


    const [
        modalExcluir,
        setModalExcluir
    ] = useState(false);


    const [
        modalConcluir,
        setModalConcluir
    ] = useState(false);


    const [
        modalDesconcluir,
        setModalDesconcluir
    ] = useState(false);


    /*
    =================================================
    EDIÇÃO / SELEÇÃO
    =================================================
    */

    const [
        editando,
        setEditando
    ] = useState(null);


    const [
        obraSelecionada,
        setObraSelecionada
    ] = useState(null);


    const [
        obraParaConcluir,
        setObraParaConcluir
    ] = useState(null);


    const [
        obraParaDesconcluir,
        setObraParaDesconcluir
    ] = useState(null);


    /*
    =================================================
    FORM
    =================================================
    */

    const [
        form,
        setForm
    ] = useState({
        ...FORM_INICIAL
    });


    /*
    =================================================
    ERRO
    =================================================
    */

    const [
        erro,
        setErro
    ] = useState("");


    /*
    =================================================
    FILTROS
    =================================================
    */

    const [
        busca,
        setBusca
    ] = useState("");


    const [
        filtroResponsavel,
        setFiltroResponsavel
    ] = useState("");


    /*
    =================================================
    CARREGAR OBRAS ATIVAS + USUÁRIOS
    =================================================
    */

    async function carregarDados() {

        setLoading(true);

        setLoadingUsuarios(true);

        setErro("");

        try {

            console.log(
                "===================================="
            );

            console.log(
                "CARREGANDO OBRAS ATIVAS"
            );

            console.log(
                "===================================="
            );


            const {
                data,
                error
            } =
                await supabase
                    .functions
                    .invoke(
                        "admin-obras",
                        {
                            body: {
                                action:
                                    "list"
                            }
                        }
                    );


            console.log(
                "RESPOSTA ADMIN-OBRAS:",
                data,
                error
            );


            if (error) {
                throw error;
            }


            if (data?.error) {

                throw new Error(
                    data.error
                );

            }

            // Carrega os valores que já existem para preencher o formulário
            // quando a obra for editada nesta mesma tela.
            const {
                data: dadosFinanceiros,
                error: erroFinanceiro
            } = await supabase.functions.invoke(
                "admin-inforfi",
                { body: { action: "list" } }
            );

            if (erroFinanceiro) {
                throw new Error(
                    `Não foi possível carregar as informações financeiras: ${erroFinanceiro.message}`
                );
            }

            if (dadosFinanceiros?.error) {
                throw new Error(dadosFinanceiros.error);
            }

            const obrasComInformacoesFinanceiras = [
                ...(Array.isArray(dadosFinanceiros?.obrasAtivas) ? dadosFinanceiros.obrasAtivas : []),
                ...(Array.isArray(dadosFinanceiros?.obrasConcluidas) ? dadosFinanceiros.obrasConcluidas : [])
            ];

            const mapaFinanceiro = {};
            obrasComInformacoesFinanceiras.forEach((obraFinanceira) => {
                if (obraFinanceira?.id != null && obraFinanceira?.informacaoFinanceira) {
                    mapaFinanceiro[String(obraFinanceira.id)] = obraFinanceira.informacaoFinanceira;
                }
            });
            setInformacoesFinanceirasPorObra(mapaFinanceiro);


            /*
            =============================================
            OBRAS ATIVAS
            =============================================
            */

            const listaObras =

                Array.isArray(
                    data?.obras
                )

                    ? data.obras

                    : [];


            setObras(
                listaObras.filter(
                    obra =>
                        obra.concluida !== true
                )
            );


            /*
            =============================================
            USUÁRIOS
            =============================================
            */

            const listaUsuarios =

                Array.isArray(
                    data?.usuarios
                )

                    ? data.usuarios

                    : [];


            setUsuarios(
                listaUsuarios
            );


            /*
            =============================================
            USUÁRIO ATUAL
            =============================================
            */

            setUsuarioAtual(

                data?.usuarioAtual
                    ? data.usuarioAtual
                    : null

            );


        }

        catch (err) {

            console.error(
                "Erro ao carregar obras:",
                err
            );


            setErro(

                err?.message ||

                "Não foi possível carregar os dados."

            );


            setObras([]);

            setUsuarios([]);

            setUsuarioAtual(null);

        }

        finally {

            setLoading(false);

            setLoadingUsuarios(false);

        }

    }

/*
=====================================================
CARREGAR ORÇAMENTOS APROVADOS
=====================================================
*/

async function carregarOrcamentosAprovados() {

    setLoadingOrcamentosAprovados(true);

    try {

        const {
            data,
            error
        } =
            await supabase
                .from("orcamentos")
                .select(`
                    id,
                    nome,
                    codigo,
                    cliente,
                    arquiteto_empresa,
                    status
                `)
                .eq(
                    "status",
                    "ganhos"
                )
                .order(
                    "nome",
                    {
                        ascending: true
                    }
                );


        if (error) {
            throw error;
        }


        /*
=====================================================
ORÇAMENTOS APROVADOS
INCLUINDO ORÇAMENTOS PRINCIPAIS E ADITIVOS
=====================================================
*/

setOrcamentosAprovados(
    data || []
);

    }

    catch (err) {

        console.error(
            "Erro ao carregar orçamentos aprovados:",
            err
        );

        setOrcamentosAprovados([]);

        setErro(
            err?.message ||
            "Não foi possível carregar os orçamentos aprovados."
        );

    }

    finally {

        setLoadingOrcamentosAprovados(false);

    }

}
    /*
    =================================================
    CARREGAR OBRAS CONCLUÍDAS
    =================================================
    */

    async function carregarObrasConcluidas() {

        setLoadingConcluidas(true);

        try {

            const {
                data,
                error
            } =
                await supabase
                    .functions
                    .invoke(
                        "admin-obras",
                        {
                            body: {
                                action:
                                    "list_concluidas"
                            }
                        }
                    );


            if (error) {
                throw error;
            }


            if (data?.error) {

                throw new Error(
                    data.error
                );

            }


            const lista =

                Array.isArray(
                    data?.obras
                )

                    ? data.obras

                    : [];


            setObrasConcluidas(

                lista.filter(
                    obra =>
                        obra.concluida === true
                )

            );

        }

        catch (err) {

            console.error(
                "Erro ao carregar obras concluídas:",
                err
            );


            setErro(

                err?.message ||

                "Não foi possível carregar as obras concluídas."

            );


            setObrasConcluidas([]);

        }

        finally {

            setLoadingConcluidas(false);

        }

    }


    /*
    =================================================
    CARREGAR AO ABRIR
    =================================================
    */

    useEffect(() => {

        carregarDados();

        carregarObrasConcluidas();

    }, []);


    /*
    =================================================
    TROCAR ABA
    =================================================
    */

    function trocarAba(
        novaAba
    ) {

        setAba(
            novaAba
        );

        setBusca("");

        setFiltroResponsavel("");

        setErro("");

        if (
            novaAba === "concluidas"
        ) {

            carregarObrasConcluidas();

        }

    }


    /*
    =================================================
    RESTAURAR RASCUNHO
    =================================================
    */

    useEffect(() => {

        try {

            const salvo =
                sessionStorage.getItem(
                    STORAGE_KEY
                );


            if (!salvo) {
                return;
            }


            const dados =
                JSON.parse(
                    salvo
                );


            if (
                dados?.form
            ) {

                setForm({

                    ...FORM_INICIAL,

                    ...dados.form

                });

            }


            if (dados?.editando) {
                setEditando(dados.editando);
            }

            if (dados?.orcamentoSelecionadoId) {
                setOrcamentoSelecionadoId(String(dados.orcamentoSelecionadoId));
            }


            if (
                dados?.modal === true
            ) {

                setModal(
                    true
                );

            }

        }

        catch (error) {

            console.error(
                "Erro ao restaurar rascunho:",
                error
            );

        }

    }, []);


    /*
    =================================================
    SALVAR RASCUNHO
    =================================================
    */

    useEffect(() => {

        if (!modal) {
            return;
        }


        try {

            sessionStorage.setItem(

                STORAGE_KEY,

                JSON.stringify({

                    form,

                    editando,

                    orcamentoSelecionadoId,

                    modal: true

                })

            );

        }

        catch (error) {

            console.error(
                "Erro ao salvar rascunho:",
                error
            );

        }

    }, [
        form,
        editando,
        orcamentoSelecionadoId,
        modal
    ]);


    /*
    =================================================
    LIMPAR RASCUNHO
    =================================================
    */

    function limparRascunho() {

        try {

            sessionStorage.removeItem(
                STORAGE_KEY
            );

        }

        catch (error) {

            console.error(
                "Erro ao limpar rascunho:",
                error
            );

        }

    }


    /*
    =================================================
    IDENTIFICAR ADMINISTRADOR
    =================================================
    */

    const ehAdministrador =
        Number(
            usuarioAtual?.role_id
        ) === 1;


    /*
    =================================================
    IDENTIFICAR PRODUÇÃO
    =================================================
    */

    const ehProducao =
        Number(
            usuarioAtual?.role_id
        ) === 3;


    /*
    =================================================
    PERMISSÃO ESPECIAL
    =================================================
    */

    const podeVerTodasObras =
        usuarioAtual?.pode_ver_todas_obras === true;


    /*
    =================================================
    USUÁRIOS VÁLIDOS
    =================================================
    */

    const usuariosValidos = useMemo(() => {

        return (

            usuarios

                .filter(
                    usuario =>
                        Boolean(
                            usuario?.username
                        )
                )

                .sort(
                    (a, b) =>
                        String(
                            a.username
                        ).localeCompare(
                            String(
                                b.username
                            ),
                            "pt-BR"
                        )
                )

        );

    }, [
        usuarios
    ]);


    /*
    =================================================
    RDO
    =================================================
    */

    const usuariosRdo = useMemo(() => {

        return usuariosValidos.filter(

            usuario =>
                Number(
                    usuario.role_id
                ) === ROLE_RDO

        );

    }, [
        usuariosValidos
    ]);


    /*
    =================================================
    MARCENEIROS
    =================================================
    */

    const usuariosMarceneiros = useMemo(() => {

        return usuariosValidos.filter(

            usuario =>
                Number(
                    usuario.role_id
                ) === ROLE_MARCENEIRO

        );

    }, [
        usuariosValidos
    ]);


    /*
    =================================================
    PROJETISTAS
    =================================================
    */

    const usuariosProjetistas = useMemo(() => {

        return usuariosValidos.filter(

            usuario =>
                Number(
                    usuario.role_id
                ) === ROLE_PROJETISTA

        );

    }, [
        usuariosValidos
    ]);


    /*
    =================================================
    FILTRAR OBRAS ATIVAS
    =================================================
    */

    const obrasFiltradas = useMemo(() => {

        const termo =
            busca
                .trim()
                .toLowerCase();


        const responsavel =
            filtroResponsavel
                .trim()
                .toLowerCase();


        return obras.filter(

            obra => {

                /*
                =========================================
                FILTRO RESPONSÁVEL
                =========================================
                */

                if (

                    responsavel &&

                    (

                        ehAdministrador ||

                        podeVerTodasObras

                    )

                ) {

                    const rdo =
                        String(
                            obra.rdo_nome || ""
                        )
                            .trim()
                            .toLowerCase();


                    const marceneiro =
                        String(
                            obra.marceneiro_nome || ""
                        )
                            .trim()
                            .toLowerCase();


                    const projetista =
                        String(
                            obra.projetista_nome || ""
                        )
                            .trim()
                            .toLowerCase();


                    const corresponde =

                        rdo === responsavel ||

                        marceneiro === responsavel ||

                        projetista === responsavel;


                    if (
                        !corresponde
                    ) {

                        return false;

                    }

                }


                /*
                =========================================
                BUSCA
                =========================================
                */

                if (!termo) {

                    return true;

                }


                const campos = [

                    obra.nome,

                    obra.endereco,

                    obra.cliente_nome,

                    obra.arquiteto_empresa,

                    obra.rdo_nome,

                    obra.marceneiro_nome,

                    obra.projetista_nome,

                    obra.data_inicio_esperada,

                    obra.valor,

                    obra.dias_finalizacao_esperado,

                    obra.fase

                ];


                return campos.some(

                    campo =>

                        String(
                            campo ?? ""
                        )
                            .toLowerCase()
                            .includes(
                                termo
                            )

                );

            }

        );

    }, [

        obras,

        busca,

        filtroResponsavel,

        ehAdministrador,

        podeVerTodasObras

    ]);


    /*
    =================================================
    FILTRAR CONCLUÍDAS
    =================================================
    */

    const obrasConcluidasFiltradas = useMemo(() => {

        const termo =
            busca
                .trim()
                .toLowerCase();


        if (!termo) {

            return obrasConcluidas;

        }


        return obrasConcluidas.filter(

            obra => {

                const campos = [

                    obra.nome,

                    obra.endereco,

                    obra.cliente_nome,

                    obra.arquiteto_empresa,

                    obra.rdo_nome,

                    obra.marceneiro_nome,

                    obra.projetista_nome,

                    obra.data_inicio_esperada,

                    obra.valor,

                    obra.dias_finalizacao_esperado,

                    obra.fase,

                    obra.concluida_at

                ];


                return campos.some(

                    campo =>

                        String(
                            campo ?? ""
                        )
                            .toLowerCase()
                            .includes(
                                termo
                            )

                );

            }

        );

    }, [

        obrasConcluidas,

        busca

    ]);


    /*
    =================================================
    OBRAS EXIBIDAS
    =================================================
    */

    const obrasExibidas =

        aba === "ativas"

            ? obrasFiltradas

            : obrasConcluidasFiltradas;


    /*
    =================================================
    CONTADORES
    =================================================
    */

    const quantidadeObrasAtivas =
        obrasFiltradas.length;


    const quantidadeObrasConcluidas =
        obrasConcluidas.length;


    /*
    =================================================
    TEXTO DE VISUALIZAÇÃO
    =================================================
    */

    const textoVisualizacao =

        aba === "concluidas"

            ? "Todas as concluídas"

            : ehAdministrador

                ? (

                    filtroResponsavel

                        ? "Obras do responsável"

                        : "Todas as obras"

                )

                : podeVerTodasObras

                    ? (

                        filtroResponsavel

                            ? "Obras do responsável"

                            : "Todas as obras"

                    )

                    : "Minhas obras";


    /*
    =================================================
    LIMPAR FILTROS
    =================================================
    */

    function limparFiltros() {

        setBusca("");

        setFiltroResponsavel("");

    }

/*
=====================================================
MOVER OBRA PARA OUTRA FASE
=====================================================
*/

async function moverObraParaFase(
    obraId,
    novaFase
) {

    const obra = obras.find(
        item => String(item.id) === String(obraId)
    );

    if (!obra) {
        return;
    }

    if (!FASES_OBRA.includes(novaFase)) {
        setMensagemKanban({
            tipo: "erro",
            texto: "Essa fase não é permitida."
        });

        return;
    }

    if (obra.fase === novaFase) {
        return;
    }

    if (faseAtualizandoId !== null) {
        return;
    }

    setMensagemKanban(null);
    setFaseAtualizandoId(obra.id);

    try {

        const {
            data,
            error
        } = await supabase.functions.invoke(
            "admin-obras",
            {
                body: {
                    action: "update_phase",
                    id: obra.id,
                    fase: novaFase
                }
            }
        );

        if (error) {
            throw error;
        }

        if (data?.error) {
            throw new Error(data.error);
        }

        if (!data?.obra) {
            throw new Error(
                "O servidor não confirmou a alteração da fase."
            );
        }

        setObras(atual =>
            atual.map(item =>
                String(item.id) === String(obra.id)
                    ? {
                        ...item,
                        fase: data.obra.fase
                    }
                    : item
            )
        );

        setMensagemKanban({
            tipo: "sucesso",
            texto: `${obra.nome}: fase alterada para ${novaFase}.`
        });

    } catch (error) {

        console.error(
            "Erro ao alterar fase da obra:",
            error
        );

        setMensagemKanban({
            tipo: "erro",
            texto:
                error?.message ||
                "Não foi possível alterar a fase da obra."
        });

    } finally {

        setFaseAtualizandoId(null);
        setObraArrastadaId(null);
        setColunaFaseHover(null);

    }

}


/*
=====================================================
INICIAR ARRASTE
=====================================================
*/

function iniciarArrasteObra(
    event,
    obra
) {

    if (faseAtualizandoId !== null) {
        event.preventDefault();
        return;
    }

    setObraArrastadaId(obra.id);

    event.dataTransfer.effectAllowed = "move";

    event.dataTransfer.setData(
        "text/plain",
        String(obra.id)
    );

}


/*
=====================================================
ARRASTAR SOBRE COLUNA
=====================================================
*/

function arrastarSobreColuna(
    event,
    fase
) {

    event.preventDefault();

    if (faseAtualizandoId !== null) {
        return;
    }

    event.dataTransfer.dropEffect = "move";

    setColunaFaseHover(fase);

}


/*
=====================================================
SAIR DA COLUNA
=====================================================
*/

function sairDaColuna(event) {

    if (
        !event.currentTarget.contains(
            event.relatedTarget
        )
    ) {
        setColunaFaseHover(null);
    }

}


/*
=====================================================
SOLTAR CARTÃO
=====================================================
*/

function soltarObraNaColuna(
    event,
    novaFase
) {

    event.preventDefault();

    const obraId =
        event.dataTransfer.getData("text/plain") ||
        obraArrastadaId;

    setColunaFaseHover(null);

    if (!obraId) {
        return;
    }

    moverObraParaFase(
        obraId,
        novaFase
    );

}


/*
=====================================================
FINALIZAR ARRASTE
=====================================================
*/

function finalizarArrasteObra() {

    setObraArrastadaId(null);
    setColunaFaseHover(null);

}

/*
=====================================================
FILTRAR ORÇAMENTOS APROVADOS
=====================================================
*/

const orcamentosAprovadosFiltrados = useMemo(() => {
    const termo = buscaOrcamento.trim().toLowerCase();

    if (!termo) {
        return orcamentosAprovados;
    }

    return orcamentosAprovados.filter((orcamento) => {
        const campos = [
            orcamento.nome,
            orcamento.cliente,
            orcamento.arquiteto_empresa,
            orcamento.codigo
        ];

        return campos.some((campo) =>
            String(campo ?? "").toLowerCase().includes(termo)
        );
    });
}, [orcamentosAprovados, buscaOrcamento]);


/*
=====================================================
SELECIONAR ORÇAMENTO APROVADO
=====================================================
*/

function selecionarOrcamentoAprovado(
    e
) {

    const orcamentoId =
        e.target.value;


    setOrcamentoSelecionadoId(
        orcamentoId
    );


    const orcamentoSelecionado =
        orcamentosAprovados.find(

            orcamento =>
                String(
                    orcamento.id
                ) ===
                String(
                    orcamentoId
                )

        );


    if (
        !orcamentoSelecionado
    ) {

        setForm(
            prev => ({
                ...prev,

                nome: "",

                cliente_nome: "",

                arquiteto_empresa: ""

            })
        );

        return;

    }


    setForm(
        prev => ({

            ...prev,

            nome:
                orcamentoSelecionado.nome ||
                "",

            cliente_nome:
                orcamentoSelecionado.cliente ||
                "",

            arquiteto_empresa:
                orcamentoSelecionado.arquiteto_empresa ||
                ""

        })
    );

}

    /*
    =================================================
    ABRIR NOVA OBRA
    =================================================
    */

   function abrirNovaObra() {

    limparRascunho();

    setEditando(null);

    setOrcamentoSelecionadoId("");
    setBuscaOrcamento("");

    setForm({
        ...FORM_INICIAL
    });

    setErro("");

    setModal(true);

    carregarOrcamentosAprovados();

}


    /*
    =================================================
    ABRIR EDIÇÃO
    =================================================
    */

    function abrirEdicao(
        obra
    ) {

        limparRascunho();

        setEditando(
            obra
        );

        setOrcamentoSelecionadoId(
            String(obra.orcamento_id || obra.orcamento_aprovado_id || "")
        );
        setBuscaOrcamento("");

        carregarOrcamentosAprovados();

        setForm({

            nome:
                obra.nome || "",

            endereco:
                obra.endereco || "",

            cliente_nome:
                obra.cliente_nome || "",

            arquiteto_empresa:
                obra.arquiteto_empresa || "",

            data_inicio_esperada:
                obra.data_inicio_esperada || "",

            valor:

                obra.valor !== null &&

                obra.valor !== undefined

                    ? String(
                        obra.valor
                    )

                    : "",

            rdo_nome:
                obra.rdo_nome || "",

            marceneiro_nome:
                obra.marceneiro_nome || "",

            projetista_nome:
                obra.projetista_nome || "",

            dias_finalizacao_esperado:

                obra.dias_finalizacao_esperado !== null &&

                obra.dias_finalizacao_esperado !== undefined

                    ? String(
                        obra.dias_finalizacao_esperado
                    )

                    : "",

            fase:
                obra.fase || "",

            teto_custo: valorFinanceiroParaFormulario(
                informacoesFinanceirasPorObra[String(obra.id)]?.teto_custo
            ),
            meta_custo: valorFinanceiroParaFormulario(
                informacoesFinanceirasPorObra[String(obra.id)]?.meta_custo
            ),
            valor_contrato: valorFinanceiroParaFormulario(
                informacoesFinanceirasPorObra[String(obra.id)]?.valor_contrato
            ),
            comissao_bonificacao_taxa: valorFinanceiroParaFormulario(
                informacoesFinanceirasPorObra[String(obra.id)]?.comissao_bonificacao_taxa
            ),
            valor_destinado_producao: valorFinanceiroParaFormulario(
                informacoesFinanceirasPorObra[String(obra.id)]?.valor_destinado_producao
            ),
            expectativa_ganho_marceneiro: valorFinanceiroParaFormulario(
                informacoesFinanceirasPorObra[String(obra.id)]?.expectativa_ganho_marceneiro
            ),
            outros: valorFinanceiroParaFormulario(
                informacoesFinanceirasPorObra[String(obra.id)]?.outros
            )

        });


        setErro("");

        setModal(true);

    }


    /*
    =================================================
    CONCLUIR
    =================================================
    */

    function abrirConclusao(
        obra
    ) {

        setObraParaConcluir(
            obra
        );

        setErro("");

        setModalConcluir(
            true
        );

    }


    function fecharConclusao() {

        if (concluindo) {
            return;
        }


        setModalConcluir(
            false
        );

        setObraParaConcluir(
            null
        );

        setErro("");

    }


    async function confirmarConclusao() {

        if (
            !obraParaConcluir?.id
        ) {

            return;

        }


        setConcluindo(true);

        setErro("");


        try {

            const {
                data,
                error
            } =
                await supabase
                    .functions
                    .invoke(
                        "admin-obras",
                        {
                            body: {

                                action:
                                    "complete",

                                id:
                                    obraParaConcluir.id

                            }
                        }
                    );


            if (error) {
                throw error;
            }


            if (data?.error) {

                throw new Error(
                    data.error
                );

            }


            setModalConcluir(
                false
            );

            setObraParaConcluir(
                null
            );


            await carregarDados();

            await carregarObrasConcluidas();

        }

        catch (err) {

            console.error(
                "Erro ao concluir obra:",
                err
            );


            setErro(

                err?.message ||

                "Não foi possível concluir a obra."

            );

        }

        finally {

            setConcluindo(false);

        }

    }


    /*
    =================================================
    DESCONCLUIR
    =================================================
    */

    function abrirDesconclusao(
        obra
    ) {

        setObraParaDesconcluir(
            obra
        );

        setErro("");

        setModalDesconcluir(
            true
        );

    }


    function fecharDesconclusao() {

        if (desconcluindo) {
            return;
        }


        setModalDesconcluir(
            false
        );

        setObraParaDesconcluir(
            null
        );

        setErro("");

    }


    async function confirmarDesconclusao() {

        if (
            !obraParaDesconcluir?.id
        ) {

            return;

        }


        setDesconcluindo(true);

        setErro("");


        try {

            const {
                data,
                error
            } =
                await supabase
                    .functions
                    .invoke(
                        "admin-obras",
                        {
                            body: {

                                action:
                                    "uncomplete",

                                id:
                                    obraParaDesconcluir.id

                            }
                        }
                    );


            if (error) {
                throw error;
            }


            if (data?.error) {

                throw new Error(
                    data.error
                );

            }


            setModalDesconcluir(
                false
            );

            setObraParaDesconcluir(
                null
            );


            await carregarDados();

            await carregarObrasConcluidas();


            /*
            =============================================
            VOLTAR AUTOMATICAMENTE PARA ATIVAS
            =============================================
            */

            setAba("ativas");

        }

        catch (err) {

            console.error(
                "Erro ao desconcluir obra:",
                err
            );


            setErro(

                err?.message ||

                "Não foi possível desconcluir a obra."

            );

        }

        finally {

            setDesconcluindo(false);

        }

    }


    /*
    =================================================
    FECHAR MODAL
    =================================================
    */

    function fecharModal() {

        if (salvando) {
            return;
        }


        setModal(false);

        setEditando(null);

        setOrcamentoSelecionadoId("");
        setBuscaOrcamento("");

        setForm({
            ...FORM_INICIAL
        });

        setErro("");

        limparRascunho();

    }


    /*
    =================================================
    ALTERAR CAMPO
    =================================================
    */

    function alterarCampo(
        e
    ) {

        const {
            name,
            value
        } = e.target;


        setForm(

            prev => ({

                ...prev,

                [name]:
                    value

            })

        );

    }


    /*
    =================================================
    SALVAR OBRA
    =================================================
    */

    async function salvarObra(e) {
        e.preventDefault();
        setErro("");

        if (!String(form.nome ?? "").trim()) {
            setErro("Informe o nome da obra.");
            return;
        }

          if (!editando && !String(orcamentoSelecionadoId ?? "").trim()) {
            console.error(
                "Nenhum orçamento ganho foi selecionado.",
                { orcamentoSelecionadoId }
            );
            setErro("Selecione um orçamento na fase Ganhos antes de criar a obra.");
            return;
        }

        if (form.valor !== "" && Number(form.valor) < 0) {
            setErro("O valor não pode ser negativo.");
            return;
        }

        if (
            form.dias_finalizacao_esperado !== "" &&
            Number(form.dias_finalizacao_esperado) < 0
        ) {
            setErro("O número de dias não pode ser negativo.");
            return;
        }

        if (
            form.rdo_nome &&
            !usuariosRdo.some((usuario) => usuario.username === form.rdo_nome)
        ) {
            setErro("O RDO selecionado não está disponível.");
            return;
        }

        if (
            form.marceneiro_nome &&
            !usuariosMarceneiros.some((usuario) => usuario.username === form.marceneiro_nome)
        ) {
            setErro("O marceneiro selecionado não está disponível.");
            return;
        }

        if (
            form.projetista_nome &&
            !usuariosProjetistas.some((usuario) => usuario.username === form.projetista_nome)
        ) {
            setErro("O projetista selecionado não está disponível.");
            return;
        }

        for (const campo of CAMPOS_FINANCEIROS_OBRA) {
            const valorFinanceiro = form[campo];
            if (valorFinanceiro !== "" && (!Number.isFinite(Number(valorFinanceiro)) || Number(valorFinanceiro) < 0)) {
                setErro("Os valores financeiros devem ser números válidos e não podem ser negativos.");
                return;
            }
        }

        setSalvando(true);

        try {
            // Na edição, mantém o vínculo atual quando não houver outro orçamento selecionado.
            const orcamentoId = String(
                orcamentoSelecionadoId ||
                editando?.orcamento_id ||
                editando?.orcamento_aprovado_id ||
                ""
            ).trim() || null;

            const payload = {
                action: editando ? "update" : "create",
                orcamento_id: orcamentoId,
                // Mantido para compatibilidade com versões da Edge Function que leem este nome.
                orcamento_aprovado_id: orcamentoId,
                ...(editando ? { id: editando.id } : {}),
                nome: String(form.nome ?? "").trim(),
                endereco: String(form.endereco ?? "").trim(),
                cliente_nome: String(form.cliente_nome ?? "").trim(),
                arquiteto_empresa: String(form.arquiteto_empresa ?? "").trim(),
                data_inicio_esperada: form.data_inicio_esperada || null,
                valor: form.valor !== "" ? Number(form.valor) : null,
                rdo_nome: form.rdo_nome || null,
                marceneiro_nome: form.marceneiro_nome || null,
                projetista_nome: form.projetista_nome || null,
                dias_finalizacao_esperado:
                    form.dias_finalizacao_esperado !== ""
                        ? Number(form.dias_finalizacao_esperado)
                        : null,
                fase: String(form.fase ?? "").trim() || null
            };

            console.group("SALVANDO OBRA — DIAGNÓSTICO");
            console.log("ID DO ORÇAMENTO SELECIONADO:", orcamentoSelecionadoId);
            console.log("ID DO ORÇAMENTO ENVIADO:", orcamentoId);
            console.log(
                "PAYLOAD COMPLETO ENVIADO PARA ADMIN-OBRAS:\n" +
                JSON.stringify(payload, null, 2)
            );
            console.groupEnd();

            const { data, error } = await supabase.functions.invoke("admin-obras", {
                body: payload
            });

            console.group("RESPOSTA ADMIN-OBRAS — DIAGNÓSTICO");
            console.log(
                "RESPOSTA COMPLETA (JSON):\n" +
                JSON.stringify(data, null, 2)
            );
            console.log("OBJETO DE ERRO DA CHAMADA:", error);
            if (error) {
                console.error("MENSAGEM DO ERRO:", error.message || String(error));
                console.error("CONTEXTO DO ERRO:", error.context || null);
            }
            console.groupEnd();

            if (error) {
                throw error;
            }

            if (data?.error) {
                throw new Error(data.error);
            }

            // A tela Obras é o único formulário para esses dados.
            // Salva/atualiza a ficha financeira vinculada à obra recém-salva.
            const obraSalva = data?.obra || (editando ? editando : null);
            const obraIdSalva = obraSalva?.id ?? editando?.id;

            if (obraIdSalva == null) {
                throw new Error("A obra foi salva, mas não foi possível identificar seu ID para registrar os dados financeiros.");
            }

            // Se a gravação financeira falhar, o próximo clique fará UPDATE
            // da obra recém-criada, em vez de criar uma segunda obra.
            if (!editando) {
                setEditando({ ...obraSalva, id: obraIdSalva });
            }

            const informacaoFinanceiraAtual =
                informacoesFinanceirasPorObra[String(obraIdSalva)] || null;

            const temValoresFinanceiros = CAMPOS_FINANCEIROS_OBRA.some(
                (campo) => String(form[campo] ?? "").trim() !== ""
            );

            // Não cria ficha vazia para obras sem valores financeiros.
            // Se já houver uma ficha, os campos podem ser limpos por aqui.
            if (informacaoFinanceiraAtual?.id || temValoresFinanceiros) {
                const payloadFinanceiro = {
                    action: informacaoFinanceiraAtual?.id ? "update" : "create",
                    ...(informacaoFinanceiraAtual?.id
                        ? { id: informacaoFinanceiraAtual.id }
                        : { obra_id: obraIdSalva }),
                    ...Object.fromEntries(
                        CAMPOS_FINANCEIROS_OBRA.map((campo) => [
                            campo,
                            String(form[campo] ?? "").trim() === ""
                                ? null
                                : Number(form[campo])
                        ])
                    )
                };

                const { data: respostaFinanceira, error: erroSalvarFinanceiro } =
                    await supabase.functions.invoke("admin-inforfi", {
                        body: payloadFinanceiro
                    });

                if (erroSalvarFinanceiro) {
                    throw new Error(
                        `A obra foi salva, mas os dados financeiros não foram salvos: ${erroSalvarFinanceiro.message}. Clique em Salvar alterações para tentar novamente.`
                    );
                }

                if (respostaFinanceira?.error) {
                    throw new Error(
                        `A obra foi salva, mas os dados financeiros não foram salvos: ${respostaFinanceira.error}`
                    );
                }
            }

            limparRascunho();
            setModal(false);
            setEditando(null);
            setOrcamentoSelecionadoId("");
            setBuscaOrcamento("");
            setForm({ ...FORM_INICIAL });
            setErro("");

            await carregarDados();
            await carregarObrasConcluidas();
        } catch (err) {
            console.error("Erro ao salvar obra:", err);
            setErro(
                err?.message ||
                "Não foi possível salvar a obra. Consulte o console para ver os detalhes."
            );
        } finally {
            setSalvando(false);
        }
    }


    /*
    =================================================
    EXCLUSÃO
    =================================================
    */

    function abrirExclusao(
        obra
    ) {

        setObraSelecionada(
            obra
        );

        setErro("");

        setModalExcluir(true);

    }


    function fecharExclusao() {

        if (salvando) {
            return;
        }


        setModalExcluir(false);

        setObraSelecionada(null);

        setErro("");

    }


    async function excluirObra() {

        if (
            !obraSelecionada?.id
        ) {

            return;

        }


        setSalvando(true);

        setErro("");


        try {

            const {
                data,
                error
            } =
                await supabase
                    .functions
                    .invoke(
                        "admin-obras",
                        {
                            body: {

                                action:
                                    "delete",

                                id:
                                    obraSelecionada.id

                            }
                        }
                    );


            if (error) {
                throw error;
            }


            if (data?.error) {

                throw new Error(
                    data.error
                );

            }


            fecharExclusao();


            await carregarDados();

            await carregarObrasConcluidas();

        }

        catch (err) {

            console.error(
                "Erro ao excluir obra:",
                err
            );


            setErro(

                err?.message ||

                "Não foi possível excluir a obra."

            );

        }

        finally {

            setSalvando(false);

        }

    }


    /*
    =================================================
    TEXTO DO USUÁRIO
    =================================================
    */

    function textoUsuario(
        usuario
    ) {

        if (!usuario) {
            return "";
        }


        if (
            usuario.nome
        ) {

            return (
                `${usuario.username} — ${usuario.nome}`
            );

        }


        return (
            usuario.username
        );

    }


    /*
    =================================================
    FORMATAR DATA
    =================================================
    */

    function formatarData(
        data
    ) {

        if (!data) {
            return "-";
        }


        const partes =
            String(
                data
            ).split("-");


        if (
            partes.length !== 3
        ) {
            return "-";
        }


        const [
            ano,
            mes,
            dia
        ] =
            partes;


        return (
            `${dia}/${mes}/${ano}`
        );

    }


    /*
    =================================================
    FORMATAR DATA/HORA
    =================================================
    */

    function formatarDataHora(
        data
    ) {

        if (!data) {
            return "-";
        }


        const dataObj =
            new Date(
                data
            );


        if (
            Number.isNaN(
                dataObj.getTime()
            )
        ) {

            return "-";

        }


        return dataObj.toLocaleDateString(
            "pt-BR"
        );

    }


    /*
    =================================================
    FORMATAR MOEDA
    =================================================
    */

    function formatarMoeda(
        valor
    ) {

        if (

            valor === null ||

            valor === undefined ||

            valor === ""

        ) {

            return "-";

        }


        const numero =
            Number(
                valor
            );


        if (
            Number.isNaN(numero)
        ) {

            return "-";

        }


        return numero.toLocaleString(

            "pt-BR",

            {

                style:
                    "currency",

                currency:
                    "BRL"

            }

        );

    }


    /*
    =================================================
    RENDER
    =================================================
    */

    return (

        <section className="obras-page">


            {/* =================================================
                HEADER
            ================================================= */}

            <header className="obras-header">


                <div className="obras-header-left">


                    <button

                        type="button"

                        className="obras-back"

                        onClick={() =>
                            navigate(
                                "/admin/producao"
                            )
                        }

                        title="Voltar para Produção"

                    >

                        <FiArrowLeft />

                    </button>


                    <div>

                        <span>
                            PRODUÇÃO
                        </span>


                        <h1>
                            Obras
                        </h1>


                        <p>
                            Gerencie as obras cadastradas
                            para a produção.
                        </p>

                    </div>

                </div>


                <div className="obras-header-actions">


                    <button

                        type="button"

                        className="obras-btn-refresh"

                        onClick={() => {

                            carregarDados();

                            carregarObrasConcluidas();

                        }}

                        disabled={

                            loading ||

                            loadingConcluidas

                        }

                    >

                        <FiRefreshCw

                            className={

                                (

                                    loading ||

                                    loadingConcluidas

                                )

                                    ? "girando"

                                    : ""

                            }

                        />

                        Atualizar

                    </button>


                    {

                        aba === "ativas" &&

                        (

                            <button

                                type="button"

                                className="obras-btn-add"

                                onClick={
                                    abrirNovaObra
                                }

                            >

                                <FiPlus />

                                Nova obra

                            </button>

                        )

                    }


                </div>


            </header>


            {/* =================================================
                ERRO
            ================================================= */}

            {

                erro &&

                !modal &&

                !modalExcluir &&

                !modalConcluir &&

                !modalDesconcluir &&

                (

                    <div className="obras-error">

                        {
                            erro
                        }

                    </div>

                )

            }


            {/* =================================================
                RESUMO
            ================================================= */}

            <div className="obras-summary">


                <div>

                    <span>
                        OBRAS EM ANDAMENTO
                    </span>

                    <strong>
                        {
                            quantidadeObrasAtivas
                        }
                    </strong>

                </div>


                <div>

                    <span>
                        OBRAS CONCLUÍDAS
                    </span>

                    <strong>
                        {
                            quantidadeObrasConcluidas
                        }
                    </strong>

                </div>


            </div>


            {/* =================================================
                ABAS
            ================================================= */}

            <section className="obras-abas">


                <button

                    type="button"

                    className={

                        aba === "ativas"

                            ? "ativa"

                            : ""

                    }

                    onClick={() =>
                        trocarAba(
                            "ativas"
                        )
                    }

                >

                    Em andamento

                    <span>

                        {
                            quantidadeObrasAtivas
                        }

                    </span>

                </button>


                <button

                    type="button"

                    className={

                        aba === "concluidas"

                            ? "ativa"

                            : ""

                    }

                    onClick={() =>
                        trocarAba(
                            "concluidas"
                        )
                    }

                >

                    Concluídas

                    <span>

                        {
                            quantidadeObrasConcluidas
                        }

                    </span>

                </button>


            </section>


            {/* =================================================
                FILTROS
            ================================================= */}

            <section className="obras-filtros">


                <div className="obras-filtro-busca">


                    <FiSearch />


                    <input

                        type="text"

                        value={
                            busca
                        }

                        onChange={e =>
                            setBusca(
                                e.target.value
                            )
                        }

                        placeholder={

                            aba === "ativas"

                                ? "Buscar por obra, endereço, cliente, arquiteto, RDO, marceneiro, projetista ou fase..."

                                : "Buscar entre as obras concluídas..."

                        }

                    />


                    {

                        busca && (

                            <button

                                type="button"

                                className="obras-filtro-limpar"

                                onClick={() =>
                                    setBusca("")
                                }

                                title="Limpar busca"

                            >

                                <FiX />

                            </button>

                        )

                    }


                </div>


                {

                    aba === "ativas" &&

                    (

                        (
                            ehAdministrador ||

                            podeVerTodasObras
                        )

                        &&

                        (

                            <div className="obras-filtro-responsavel">


                                <FiFilter />


                                <select

                                    value={
                                        filtroResponsavel
                                    }

                                    onChange={e =>
                                        setFiltroResponsavel(
                                            e.target.value
                                        )
                                    }

                                    disabled={
                                        loadingUsuarios
                                    }

                                >

                                    <option value="">

                                        {

                                            loadingUsuarios

                                                ? "Carregando responsáveis..."

                                                : "Todas as obras"

                                        }

                                    </option>


                                    {

                                        usuariosValidos.map(

                                            usuario => (

                                                <option

                                                    key={
                                                        usuario.id
                                                    }

                                                    value={
                                                        usuario.username
                                                    }

                                                >

                                                    {
                                                        textoUsuario(
                                                            usuario
                                                        )
                                                    }

                                                </option>

                                            )

                                        )

                                    }

                                </select>


                            </div>

                        )

                    )

                }


                <div className="obras-filtro-info">

                    <span>
                        Visualização
                    </span>

                    <strong>
                        {
                            textoVisualizacao
                        }
                    </strong>

                </div>
{
    aba === "ativas" && (

        <div className="obras-visualizacao-toggle">

            <button
                type="button"
                className={
                    visualizacaoObras === "kanban"
                        ? "ativa"
                        : ""
                }
                onClick={() =>
                    setVisualizacaoObras("kanban")
                }
                title="Visualização Kanban"
            >
                <FiGrid />
                Kanban
            </button>

            <button
                type="button"
                className={
                    visualizacaoObras === "lista"
                        ? "ativa"
                        : ""
                }
                onClick={() =>
                    setVisualizacaoObras("lista")
                }
                title="Visualização em tabela"
            >
                <FiList />
                Lista
            </button>

        </div>

    )
}

                {

                    (
                        busca ||

                        filtroResponsavel

                    )

                    &&

                    (

                        <button

                            type="button"

                            className="obras-filtros-clear"

                            onClick={
                                limparFiltros
                            }

                        >

                            <FiX />

                            Limpar

                        </button>

                    )

                }


            </section>


            {/* =================================================
                LISTA
            ================================================= */}

            <section className="obras-content">
                {mensagemKanban && (
    <div className={`obras-kanban-mensagem ${mensagemKanban.tipo}`}>
        {mensagemKanban.texto}
    </div>
)}


                <div className="obras-section-title">


                    <div>

                        <span>

                            {

                                aba === "ativas"

                                    ? "PRODUÇÃO"

                                    : "HISTÓRICO"

                            }

                        </span>


                        <h2>

                            {

                                aba === "ativas"

                                    ? "Obras em andamento"

                                    : "Obras concluídas"

                            }

                        </h2>

                    </div>


                    {

                        (
                            busca ||

                            filtroResponsavel

                        )

                        &&

                        (

                            <div className="obras-section-counter">

                                {

                                    obrasExibidas.length

                                }

                                {

                                    obrasExibidas.length === 1

                                        ? " obra encontrada"

                                        : " obras encontradas"

                                }

                            </div>

                        )

                    }


                </div>


                {

                    (

                        aba === "ativas"

                            ? loading

                            : loadingConcluidas

                    )

                        ? (

                            <div className="obras-loading">

                                <FiRefreshCw />

                                {

                                    aba === "ativas"

                                        ? "Carregando obras..."

                                        : "Carregando obras concluídas..."

                                }

                            </div>

                        )

                        
: (

    aba === "ativas" && visualizacaoObras === "kanban" ? (

        <div className="obras-kanban">

            {FASES_OBRA.map((fase) => {

                const obrasDaFase = obrasFiltradas.filter((obra) => {
                    const faseObra = obra.fase || "Preparação";
                    return faseObra === fase;
                });

                return (
                    <div
                        key={fase}
                        className={`obras-kanban-coluna ${
                            colunaFaseHover === fase ? "drag-over" : ""
                        }`}
                        onDragOver={(event) => arrastarSobreColuna(event, fase)}
                        onDragLeave={sairDaColuna}
                        onDrop={(event) => soltarObraNaColuna(event, fase)}
                    >

                        <div className="obras-kanban-coluna-header">

                            <div className="obras-kanban-coluna-titulo">
                                <span
                                    className={`obras-kanban-indicador ${
                                        fase === "Preparação"
                                            ? "preparacao"
                                            : fase === "Andamento"
                                                ? "andamento"
                                                : fase === "Finalizado"
                                                    ? "finalizado"
                                                    : "cancelado"
                                    }`}
                                />

                                <strong>{fase}</strong>
                            </div>

                            <span className="obras-kanban-contador">
                                {obrasDaFase.length}
                            </span>

                        </div>

                        <div className="obras-kanban-lista">

                            {obrasDaFase.length === 0 ? (

                                <div className="obras-kanban-vazio">
                                    Nenhuma obra nesta fase.
                                </div>

                            ) : (

                                obrasDaFase.map((obra) => (

                                    <article
                                        key={obra.id}
                                        className={`obras-kanban-card ${
                                            obraArrastadaId === obra.id
                                                ? "dragging"
                                                : ""
                                        }`}
                                        draggable={faseAtualizandoId === null}
                                        onDragStart={(event) =>
                                            iniciarArrasteObra(event, obra)
                                        }
                                        onDragEnd={finalizarArrasteObra}
                                    >

                                        <div className="obras-kanban-card-topo">

                                            <div>
                                                <strong className="obras-kanban-card-cliente">
                                                    {obra.nome || "Obra sem nome"}
                                                </strong>

                                                <small>
                                                    #{obra.id}
                                                </small>
                                            </div>

                                        </div>

                                        <div className="obras-kanban-card-info">

                                            <div className="obras-kanban-card-info-item">
                                                <span>Cliente</span>
                                                <strong>
                                                    {obra.cliente_nome || "-"}
                                                </strong>
                                            </div>

                                            <div className="obras-kanban-card-info-item">
                                                <span>Endereço</span>
                                                <strong>
                                                    {obra.endereco || "-"}
                                                </strong>
                                            </div>

                                            <div className="obras-kanban-card-info-item">
                                                <span>Arquiteto / Empresa</span>
                                                <strong>
                                                    {obra.arquiteto_empresa || "-"}
                                                </strong>
                                            </div>

                                            <div className="obras-kanban-card-info-item">
                                                <span>Início previsto</span>
                                                <strong>
                                                    {formatarData(obra.data_inicio_esperada)}
                                                </strong>
                                            </div>

                                            <div className="obras-kanban-card-info-item">
                                                <span>Responsáveis</span>
                                                <strong>
                                                    {obra.rdo_nome || "-"}
                                                </strong>
                                                <strong>
                                                    {obra.marceneiro_nome || "-"}
                                                </strong>
                                                <strong>
                                                    {obra.projetista_nome || "-"}
                                                </strong>
                                            </div>

                                        </div>

                                        <div className="obras-kanban-card-valor">
                                            {formatarMoeda(obra.valor)}
                                        </div>

                                        <div className="obras-kanban-card-acoes">

                                            <button
                                                type="button"
                                                className="obra-action edit"
                                                title="Editar obra"
                                                onClick={() => abrirEdicao(obra)}
                                            >
                                                <FiEdit2 />
                                            </button>

                                            <button
                                                type="button"
                                                className="obra-action complete"
                                                title="Concluir obra"
                                                onClick={() => abrirConclusao(obra)}
                                            >
                                                <FiCheck />
                                            </button>

                                            <button
                                                type="button"
                                                className="obra-action delete"
                                                title="Excluir obra"
                                                onClick={() => abrirExclusao(obra)}
                                            >
                                                <FiTrash2 />
                                            </button>

                                        </div>

                                        {faseAtualizandoId === obra.id && (
                                            <small>Atualizando fase...</small>
                                        )}

                                    </article>

                                ))

                            )}

                        </div>

                    </div>
                );
            })}

        </div>

    ) : (

        <div
            className="obras-table-wrapper"
            style={{ overflowX: "auto", width: "100%" }}
        >


                               <table
    className="obras-table"
    style={{ minWidth: "1800px" }}
>


                                    <thead>

                                        <tr>

                                            <th>
                                                Obra
                                            </th>

                                            <th>
                                                Fase
                                            </th>

                                            <th>
                                                Endereço
                                            </th>

                                            <th>
                                                Cliente
                                            </th>

                                            <th>
                                                Arquiteto / Empresa
                                            </th>

                                            <th>
                                                Início
                                            </th>

                                            <th>
                                                Valor
                                            </th>
<th>Teto de custo</th>
<th>Meta de custo</th>
<th>Valor do contrato</th>
<th>Comissão / bonificação / taxa</th>
<th>Destinado à produção</th>
<th>Ganho do marceneiro</th>
<th>Outros</th>
                                            <th>
                                                RDO
                                            </th>

                                            <th>
                                                Marceneiro
                                            </th>

                                            <th>
                                                Projetista
                                            </th>

                                            <th>
                                                Dias
                                            </th>

                                            {

                                                aba === "concluidas"

                                                    ? (

                                                        <th>
                                                            Concluída em
                                                        </th>

                                                    )

                                                    : (

                                                        <th>
                                                            Ações
                                                        </th>

                                                    )

                                            }

                                        </tr>

                                    </thead>


                                    <tbody>


                                        {

                                            obrasExibidas.length === 0

                                                ? (

                                                    <tr>

                                                        <td

                                                            colSpan="19"

                                                            className="obras-empty"

                                                        >

                                                            {

                                                                aba === "ativas"

                                                                    ? (

                                                                        obras.length === 0

                                                                            ? "Nenhuma obra disponível para este usuário."

                                                                            : "Nenhuma obra corresponde aos filtros."

                                                                    )

                                                                    : (

                                                                        obrasConcluidas.length === 0

                                                                            ? "Nenhuma obra concluída."

                                                                            : "Nenhuma obra concluída corresponde aos filtros."

                                                                    )

                                                            }

                                                        </td>

                                                    </tr>

                                                )

                                                : (

                                                    obrasExibidas.map(

                                                        obra => (

                                                            <tr

                                                                key={
                                                                    obra.id
                                                                }

                                                            >


                                                                <td>

                                                                    <div className="obra-nome">

                                                                        <strong>
                                                                            {
                                                                                obra.nome
                                                                            }
                                                                        </strong>

                                                                        <small>

                                                                            #

                                                                            {
                                                                                obra.id
                                                                            }

                                                                        </small>

                                                                    </div>

                                                                </td>


                                                                <td>

                                                                    <span className="obra-fase">

                                                                        {

                                                                            obra.fase ||

                                                                            "-"

                                                                        }

                                                                    </span>

                                                                </td>


                                                                <td>

                                                                    {

                                                                        obra.endereco ||

                                                                        "-"

                                                                    }

                                                                </td>


                                                                <td>

                                                                    {

                                                                        obra.cliente_nome ||

                                                                        "-"

                                                                    }

                                                                </td>


                                                                <td>

                                                                    {

                                                                        obra.arquiteto_empresa ||

                                                                        "-"

                                                                    }

                                                                </td>


                                                                <td>

                                                                    {

                                                                        formatarData(

                                                                            obra.data_inicio_esperada

                                                                        )

                                                                    }

                                                                </td>


                                                                <td>

                                                                    {

                                                                        formatarMoeda(

                                                                            obra.valor

                                                                        )

                                                                    }

                                                                </td>

<td>
    {formatarMoeda(
        informacoesFinanceirasPorObra[String(obra.id)]?.teto_custo
    )}
</td>

<td>
    {formatarMoeda(
        informacoesFinanceirasPorObra[String(obra.id)]?.meta_custo
    )}
</td>

<td>
    {formatarMoeda(
        informacoesFinanceirasPorObra[String(obra.id)]?.valor_contrato
    )}
</td>

<td>
    {formatarMoeda(
        informacoesFinanceirasPorObra[String(obra.id)]?.comissao_bonificacao_taxa
    )}
</td>

<td>
    {formatarMoeda(
        informacoesFinanceirasPorObra[String(obra.id)]?.valor_destinado_producao
    )}
</td>

<td>
    {formatarMoeda(
        informacoesFinanceirasPorObra[String(obra.id)]?.expectativa_ganho_marceneiro
    )}
</td>

<td>
    {formatarMoeda(
        informacoesFinanceirasPorObra[String(obra.id)]?.outros
    )}
</td>
                                                                <td>

                                                                    {

                                                                        obra.rdo_nome ||

                                                                        "-"

                                                                    }

                                                                </td>


                                                                <td>

                                                                    {

                                                                        obra.marceneiro_nome ||

                                                                        "-"

                                                                    }

                                                                </td>


                                                                <td>

                                                                    {

                                                                        obra.projetista_nome ||

                                                                        "-"

                                                                    }

                                                                </td>


                                                                <td>

                                                                    {

                                                                        obra.dias_finalizacao_esperado !== null &&

                                                                        obra.dias_finalizacao_esperado !== undefined

                                                                            ? `${obra.dias_finalizacao_esperado} dias`

                                                                            : "-"

                                                                    }

                                                                </td>


                                                                {

                                                                    aba === "concluidas"

                                                                        ? (

                                                                            <td>

                                                                                <div className="obra-acoes">


                                                                                    <button

                                                                                        type="button"

                                                                                        className="obra-action uncomplete"

                                                                                        title="Desconcluir obra"

                                                                                        onClick={() =>
                                                                                            abrirDesconclusao(
                                                                                                obra
                                                                                            )
                                                                                        }

                                                                                    >

                                                                                        <FiRotateCcw />

                                                                                    </button>


                                                                                    <button

                                                                                        type="button"

                                                                                        className="obra-action delete"

                                                                                        title="Excluir obra"

                                                                                        onClick={() =>
                                                                                            abrirExclusao(
                                                                                                obra
                                                                                            )
                                                                                        }

                                                                                    >

                                                                                        <FiTrash2 />

                                                                                    </button>


                                                                                </div>

                                                                            </td>

                                                                        )

                                                                        : (

                                                                            <td>

                                                                                <div className="obra-acoes">


                                                                                    <button

                                                                                        type="button"

                                                                                        className="obra-action edit"

                                                                                        title="Editar obra"

                                                                                        onClick={() =>
                                                                                            abrirEdicao(
                                                                                                obra
                                                                                            )
                                                                                        }

                                                                                    >

                                                                                        <FiEdit2 />

                                                                                    </button>


                                                                                    <button

                                                                                        type="button"

                                                                                        className="obra-action complete"

                                                                                        title="Concluir obra"

                                                                                        onClick={() =>
                                                                                            abrirConclusao(
                                                                                                obra
                                                                                            )
                                                                                        }

                                                                                    >

                                                                                        <FiCheck />

                                                                                    </button>


                                                                                    <button

                                                                                        type="button"

                                                                                        className="obra-action delete"

                                                                                        title="Excluir obra"

                                                                                        onClick={() =>
                                                                                            abrirExclusao(
                                                                                                obra
                                                                                            )
                                                                                        }

                                                                                    >

                                                                                        <FiTrash2 />

                                                                                    </button>


                                                                                </div>

                                                                            </td>

                                                                        )

                                                                }


                                                            </tr>

                                                        )

                                                    )

                                                )

                                        }


                                    </tbody>


                                </table>


                            </div>

                        ) )

                }


            </section>


            {/* =================================================
                MODAL CRIAR / EDITAR
            ================================================= */}

            {

                modal &&

                (

                    <div className="obras-modal-overlay">


                        <div className="obras-modal">


                            <header className="obras-modal-header">


                                <div>

                                    <span>

                                        {

                                            editando

                                                ? "EDITAR OBRA"

                                                : "NOVA OBRA"

                                        }

                                    </span>


                                    <h2>

                                        {

                                            editando

                                                ? "Editar obra"

                                                : "Cadastrar obra"

                                        }

                                    </h2>


                                    <p>

                                        {

                                            editando

                                                ? "Atualize as informações da obra."

                                                : "Preencha as informações para cadastrar uma nova obra."

                                        }

                                    </p>

                                </div>


                                <button

                                    type="button"

                                    className="obras-modal-close"

                                    onClick={
                                        fecharModal
                                    }

                                    disabled={
                                        salvando
                                    }

                                >

                                    <FiX />

                                </button>


                            </header>


                            <form

                                className="obras-form"

                                onSubmit={
                                    salvarObra
                                }

                            >


                                <div className="obras-form-grid">


                                    <div className="obras-form-group full">
                                        {editando ? (
                                            <>
                                                <label>
                                                    Nome da obra <span>*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="nome"
                                                    value={form.nome}
                                                    onChange={alterarCampo}
                                                    placeholder="Nome da obra"
                                                    autoComplete="off"
                                                    required
                                                />
                                            </>
                                        ) : (
                                            <>
                                                                                               <label>
                                                    Pesquisar orçamento ganho <span>*</span>
                                                </label>

                                                <input
                                                    type="text"
                                                    value={buscaOrcamento}
                                                    onChange={(e) => setBuscaOrcamento(e.target.value)}
                                                    placeholder="Digite o nome do orçamento, cliente, arquiteto ou código..."
                                                    autoComplete="off"
                                                    disabled={loadingOrcamentosAprovados}
                                                />
                                                <small>
                                                    {loadingOrcamentosAprovados
                                                        ? "Carregando orçamentos..."
                                                        : `${orcamentosAprovadosFiltrados.length} orçamento(s) encontrado(s)`}
                                                </small>

                                                <label>
                                                    Selecione o orçamento
                                                </label>
                                                <select
                                                    name="orcamento_aprovado_id"
                                                    value={orcamentoSelecionadoId}
                                                    onChange={selecionarOrcamentoAprovado}
                                                    required
                                                    disabled={
                                                        loadingOrcamentosAprovados ||
                                                        orcamentosAprovadosFiltrados.length === 0
                                                    }
                                                >
                                                    <option value="">
                                                        {loadingOrcamentosAprovados
                                                            ? "Carregando orçamentos..."
                                                            : orcamentosAprovadosFiltrados.length === 0
                                                                ? "Nenhum orçamento encontrado"
                                                                : "Selecione um orçamento"}
                                                    </option>
                                                    {orcamentosAprovadosFiltrados.map((orcamento) => (
                                                        <option key={orcamento.id} value={orcamento.id}>
                                                            {orcamento.nome || "Orçamento sem nome"}
                                                            {orcamento.codigo ? ` — ${orcamento.codigo}` : ""}
                                                            {orcamento.cliente ? ` — ${orcamento.cliente}` : ""}
                                                        </option>
                                                    ))}
                                                </select>
                                            </>
                                        )}
                                    </div>

                                    <div className="obras-form-group full">

                                        <label>
                                            Endereço
                                        </label>


                                        <input

                                            type="text"

                                            name="endereco"

                                            value={
                                                form.endereco
                                            }

                                            onChange={
                                                alterarCampo
                                            }

                                            placeholder="Rua, número, cidade..."

                                            autoComplete="off"

                                        />

                                    </div>


                                   <div className="obras-form-group">

    <label>
        Nome do cliente
    </label>

    <input

        type="text"

        name="cliente_nome"

        value={
            form.cliente_nome
        }

        onChange={
            alterarCampo
        }

        placeholder="Nome do cliente"

        autoComplete="off"


    />

</div>

                                 <div className="obras-form-group">

    <label>
        Arquiteto / Empresa
    </label>

    <input

        type="text"

        name="arquiteto_empresa"

        value={
            form.arquiteto_empresa
        }

        onChange={
            alterarCampo
        }

        placeholder="Nome do arquiteto ou empresa"

        autoComplete="off"


    />

</div>


                                    <div className="obras-form-group">

                                        <label>
                                            Data esperada de início
                                        </label>


                                        <input

                                            type="date"

                                            name="data_inicio_esperada"

                                            value={
                                                form.data_inicio_esperada
                                            }

                                            onChange={
                                                alterarCampo
                                            }

                                        />

                                    </div>


                                    <div className="obras-form-group">

                                        <label>
                                            Valor da obra
                                        </label>


                                        <input

                                            type="number"

                                            name="valor"

                                            value={
                                                form.valor
                                            }

                                            onChange={
                                                alterarCampo
                                            }

                                            placeholder="0,00"

                                            min="0"

                                            step="0.01"

                                        />

                                    </div>


                                   
<div className="obras-form-group">

    <label>
        Fase atual
    </label>

    <select
        name="fase"
        value={form.fase || "Preparação"}
        onChange={alterarCampo}
    >

        {FASES_OBRA.map(fase => (

            <option
                key={fase}
                value={fase}
            >
                {fase}
            </option>

        ))}

    </select>

</div>



                                    <div className="obras-form-group">

                                        <label>
                                            RDO
                                        </label>


                                        <select

                                            name="rdo_nome"

                                            value={
                                                form.rdo_nome
                                            }

                                            onChange={
                                                alterarCampo
                                            }

                                            disabled={
                                                loadingUsuarios
                                            }

                                        >

                                            <option value="">

                                                {

                                                    loadingUsuarios

                                                        ? "Carregando usuários..."

                                                        : usuariosRdo.length === 0

                                                            ? "Nenhum RDO disponível"

                                                            : "Selecione o RDO"

                                                }

                                            </option>


                                            {

                                                usuariosRdo.map(

                                                    usuario => (

                                                        <option

                                                            key={
                                                                usuario.id
                                                            }

                                                            value={
                                                                usuario.username
                                                            }

                                                        >

                                                            {
                                                                textoUsuario(
                                                                    usuario
                                                                )
                                                            }

                                                        </option>

                                                    )

                                                )

                                            }

                                        </select>

                                    </div>


                                    <div className="obras-form-group">

                                        <label>
                                            Marceneiro
                                        </label>


                                        <select

                                            name="marceneiro_nome"

                                            value={
                                                form.marceneiro_nome
                                            }

                                            onChange={
                                                alterarCampo
                                            }

                                            disabled={
                                                loadingUsuarios
                                            }

                                        >

                                            <option value="">

                                                {

                                                    loadingUsuarios

                                                        ? "Carregando usuários..."

                                                        : usuariosMarceneiros.length === 0

                                                            ? "Nenhum marceneiro disponível"

                                                            : "Selecione o marceneiro"

                                                }

                                            </option>


                                            {

                                                usuariosMarceneiros.map(

                                                    usuario => (

                                                        <option

                                                            key={
                                                                usuario.id
                                                            }

                                                            value={
                                                                usuario.username
                                                            }

                                                        >

                                                            {
                                                                textoUsuario(
                                                                    usuario
                                                                )
                                                            }

                                                        </option>

                                                    )

                                                )

                                            }

                                        </select>

                                    </div>


                                    <div className="obras-form-group">

                                        <label>
                                            Projetista
                                        </label>


                                        <select

                                            name="projetista_nome"

                                            value={
                                                form.projetista_nome
                                            }

                                            onChange={
                                                alterarCampo
                                            }

                                            disabled={
                                                loadingUsuarios
                                            }

                                        >

                                            <option value="">

                                                {

                                                    loadingUsuarios

                                                        ? "Carregando usuários..."

                                                        : usuariosProjetistas.length === 0

                                                            ? "Nenhum projetista disponível"

                                                            : "Selecione o projetista"

                                                }

                                            </option>


                                            {

                                                usuariosProjetistas.map(

                                                    usuario => (

                                                        <option

                                                            key={
                                                                usuario.id
                                                            }

                                                            value={
                                                                usuario.username
                                                            }

                                                        >

                                                            {
                                                                textoUsuario(
                                                                    usuario
                                                                )
                                                            }

                                                        </option>

                                                    )

                                                )

                                            }

                                        </select>

                                    </div>


                                    <div className="obras-form-group">

                                        <label>
                                            Dias esperados para finalizar
                                        </label>


                                        <input

                                            type="number"

                                            name="dias_finalizacao_esperado"

                                            value={
                                                form.dias_finalizacao_esperado
                                            }

                                            onChange={
                                                alterarCampo
                                            }

                                            placeholder="Ex.: 45"

                                            min="0"

                                            step="1"

                                        />

                                    </div>

                                    <div className="obras-form-group full">
                                        <strong>INFORMAÇÕES FINANCEIRAS</strong>
                                        <p>Preencha estes valores somente nesta tela. Eles também aparecerão em Informações financeiras para consulta.</p>
                                    </div>

                                    {[
                                        ["teto_custo", "Teto de custo"],
                                        ["meta_custo", "Meta de custo"],
                                        ["valor_contrato", "Valor de contrato"],
                                        ["comissao_bonificacao_taxa", "Comissão / Bonificação / Taxa"],
                                        ["valor_destinado_producao", "Valor destinado à produção"],
                                        ["expectativa_ganho_marceneiro", "Expectativa de ganho do marceneiro"],
                                        ["outros", "Outros"]
                                    ].map(([campo, rotulo]) => (
                                        <div className="obras-form-group" key={campo}>
                                            <label>{rotulo}</label>
                                            <input
                                                type="number"
                                                name={campo}
                                                value={form[campo]}
                                                onChange={alterarCampo}
                                                min="0"
                                                step="0.01"
                                                placeholder="Valor em R$"
                                            />
                                        </div>
                                    ))}

                                </div>


                                {

                                    erro &&

                                    (

                                        <div className="obras-form-error">

                                            {
                                                erro
                                            }

                                        </div>

                                    )

                                }


                                <footer className="obras-modal-footer">


                                    <button

                                        type="button"

                                        className="obras-btn-cancel"

                                        onClick={
                                            fecharModal
                                        }

                                        disabled={
                                            salvando
                                        }

                                    >

                                        Cancelar

                                    </button>


                                    <button

                                        type="submit"

                                        className="obras-btn-save"

                                        disabled={
                                            salvando
                                        }

                                    >

                                        {

                                            salvando

                                                ? "Salvando..."

                                                : editando

                                                    ? "Salvar alterações"

                                                    : "Criar obra"

                                        }

                                    </button>


                                </footer>


                            </form>


                        </div>


                    </div>

                )

            }


            {/* =================================================
                MODAL CONCLUIR
            ================================================= */}

            {

                modalConcluir &&

                (

                    <div className="obras-modal-overlay">


                        <div className="obras-modal obras-modal-small">


                            <header className="obras-modal-header">


                                <div>

                                    <span>
                                        CONCLUSÃO
                                    </span>


                                    <h2>
                                        Concluir obra?
                                    </h2>


                                    <p>

                                        Você está prestes a marcar a obra{" "}

                                        <strong>

                                            {
                                                obraParaConcluir?.nome
                                            }

                                        </strong>

                                        {" "}como concluída.

                                        Ela será movida para a aba de concluídas.

                                    </p>

                                </div>


                                <button

                                    type="button"

                                    className="obras-modal-close"

                                    onClick={
                                        fecharConclusao
                                    }

                                    disabled={
                                        concluindo
                                    }

                                >

                                    <FiX />

                                </button>


                            </header>


                            {

                                erro &&

                                (

                                    <div className="obras-form-error">

                                        {
                                            erro
                                        }

                                    </div>

                                )

                            }


                            <footer className="obras-modal-footer">


                                <button

                                    type="button"

                                    className="obras-btn-cancel"

                                    onClick={
                                        fecharConclusao
                                    }

                                    disabled={
                                        concluindo
                                    }

                                >

                                    Cancelar

                                </button>


                                <button

                                    type="button"

                                    className="obras-btn-complete"

                                    onClick={
                                        confirmarConclusao
                                    }

                                    disabled={
                                        concluindo
                                    }

                                >

                                    <FiCheck />

                                    {

                                        concluindo

                                            ? "Concluindo..."

                                            : "Concluir obra"

                                    }

                                </button>


                            </footer>


                        </div>


                    </div>

                )

            }


            {/* =================================================
                MODAL DESCONCLUIR
            ================================================= */}

            {

                modalDesconcluir &&

                (

                    <div className="obras-modal-overlay">


                        <div className="obras-modal obras-modal-small">


                            <header className="obras-modal-header">


                                <div>

                                    <span>
                                        RETORNAR PARA PRODUÇÃO
                                    </span>


                                    <h2>
                                        Desconcluir obra?
                                    </h2>


                                    <p>

                                        Você está prestes a retirar a obra{" "}

                                        <strong>

                                            {
                                                obraParaDesconcluir?.nome
                                            }

                                        </strong>

                                        {" "}da lista de concluídas.

                                        Ela voltará para as obras em andamento.

                                    </p>

                                </div>


                                <button

                                    type="button"

                                    className="obras-modal-close"

                                    onClick={
                                        fecharDesconclusao
                                    }

                                    disabled={
                                        desconcluindo
                                    }

                                >

                                    <FiX />

                                </button>


                            </header>


                            {

                                erro &&

                                (

                                    <div className="obras-form-error">

                                        {
                                            erro
                                        }

                                    </div>

                                )

                            }


                            <footer className="obras-modal-footer">


                                <button

                                    type="button"

                                    className="obras-btn-cancel"

                                    onClick={
                                        fecharDesconclusao
                                    }

                                    disabled={
                                        desconcluindo
                                    }

                                >

                                    Cancelar

                                </button>


                                <button

                                    type="button"

                                    className="obras-btn-uncomplete"

                                    onClick={
                                        confirmarDesconclusao
                                    }

                                    disabled={
                                        desconcluindo
                                    }

                                >

                                    <FiRotateCcw />

                                    {

                                        desconcluindo

                                            ? "Desconcluindo..."

                                            : "Desconcluir obra"

                                    }

                                </button>


                            </footer>


                        </div>


                    </div>

                )

            }


            {/* =================================================
                MODAL EXCLUSÃO
            ================================================= */}

            {

                modalExcluir &&

                (

                    <div className="obras-modal-overlay">


                        <div className="obras-modal obras-modal-small">


                            <header className="obras-modal-header">


                                <div>

                                    <span>
                                        ATENÇÃO
                                    </span>


                                    <h2>
                                        Excluir obra?
                                    </h2>


                                    <p>

                                        Você está prestes a excluir a obra{" "}

                                        <strong>

                                            {
                                                obraSelecionada?.nome
                                            }

                                        </strong>

                                        .

                                        Essa ação não poderá ser desfeita.

                                    </p>

                                </div>


                                <button

                                    type="button"

                                    className="obras-modal-close"

                                    onClick={
                                        fecharExclusao
                                    }

                                    disabled={
                                        salvando
                                    }

                                >

                                    <FiX />

                                </button>


                            </header>


                            {

                                erro &&

                                (

                                    <div className="obras-form-error">

                                        {
                                            erro
                                        }

                                    </div>

                                )

                            }


                            <footer className="obras-modal-footer">


                                <button

                                    type="button"

                                    className="obras-btn-cancel"

                                    onClick={
                                        fecharExclusao
                                    }

                                    disabled={
                                        salvando
                                    }

                                >

                                    Cancelar

                                </button>


                                <button

                                    type="button"

                                    className="obras-btn-delete"

                                    onClick={
                                        excluirObra
                                    }

                                    disabled={
                                        salvando
                                    }

                                >

                                    {

                                        salvando

                                            ? "Excluindo..."

                                            : "Excluir obra"

                                    }

                                </button>


                            </footer>


                        </div>


                    </div>

                )

            }


        </section>

    );

}