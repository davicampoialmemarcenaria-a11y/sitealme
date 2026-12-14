import React, {
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import {
    useNavigate,
    useSearchParams
} from "react-router-dom";

import {
    FiArrowLeft,
    FiPlus,
    FiSave,
    FiTrash2,
    FiX,
    FiEdit2,
    FiRefreshCw,
    FiDownload,
    FiSearch,
} from "react-icons/fi";

import { jsPDF } from "jspdf";

import { supabase } from "../../../../services/supabase";

import { useAuth } from "../../../../contexts/AuthContext";


import logoAlme from "../../../../imgs/logoamarela.png";

import imgCapaPdf from "../../../../imgs/imgcapapdf.png";

import RelatorioOrcamentos from "./RelatorioOrcamentos";


import "./TabelaOrcamento.scss";


/*
=====================================================
CONSTANTES
=====================================================
*/

const DRAFT_STORAGE_KEY =
    "alme_orcamento_novo_rascunho";

const SESSION_STATE_KEY =
    "alme_orcamento_estado_sessao";

const SESSION_SCROLL_KEY =
    "alme_orcamento_scroll";

const BASE_CACHE_STORAGE_KEY =
    "alme_orcamento_base_cache_v2";

const BASE_CACHE_TTL =
    5 * 60 * 1000;

/*
=====================================================
CACHE GLOBAL DO MÓDULO
=====================================================

Evita nova consulta da base de orçamento toda vez
que a tela é desmontada e montada novamente ao
trocar de página/guia dentro do CRM.
=====================================================
*/

let baseRuntimeCache = null;
let baseRuntimePromise = null;
let arquitetosRuntimeCache = null;
let arquitetosRuntimePromise = null;

const getSessionStateKey = (
    orcamentoId = "",
    versaoId = ""
) => {

    const quoteKey =
        String(orcamentoId || "novo").trim() || "novo";

    const versionKey =
        String(versaoId || "auto").trim() || "auto";

    return `${SESSION_STATE_KEY}:${quoteKey}:${versionKey}`;

};

const getScrollStateKey = (
    orcamentoId = "",
    versaoId = ""
) => {

    const quoteKey =
        String(orcamentoId || "novo").trim() || "novo";

    const versionKey =
        String(versaoId || "auto").trim() || "auto";

    return `${SESSION_SCROLL_KEY}:${quoteKey}:${versionKey}`;

};

const readBaseStorageCache = () => {

    try {

        const raw =
            sessionStorage.getItem(
                BASE_CACHE_STORAGE_KEY
            );

        if (!raw) {
            return null;
        }

        const parsed =
            JSON.parse(raw);

        if (!parsed?.timestamp) {
            return null;
        }

        if (
            Date.now() - Number(parsed.timestamp) >
            BASE_CACHE_TTL
        ) {
            sessionStorage.removeItem(
                BASE_CACHE_STORAGE_KEY
            );
            return null;
        }

        return parsed;

    } catch (error) {

        console.error(
            "Erro ao ler cache da base do orçamento:",
            error
        );

        return null;

    }

};

const writeBaseStorageCache = data => {

    try {

        sessionStorage.setItem(
            BASE_CACHE_STORAGE_KEY,
            JSON.stringify({
                timestamp: Date.now(),
                ...data
            })
        );

    } catch (error) {

        console.error(
            "Erro ao salvar cache da base do orçamento:",
            error
        );

    }

};

const MAX_COMPLEMENTOS = 5;

const VALOR_POR_LED = 50;

const VALOR_POR_METALON = 400;

const MAX_LED = 5;

const MAX_METALON = 30;

const OPCOES_PERFIL_CLIENTE = [
    "Profissional",
    "Empresa direto",
    "Cliente final com projeto",
    "Cliente final sem projeto"
];

const OPCOES_REFERENCIA = [
    "Apartamento",
    "Casa",
    "Prédio",
    "Clínica",
    "Loja",
    "Escritório",
    "Centro religioso",
    "Clube",
    "Escola"
];

const OPCOES_CAMINHO_CLIENTE = [
    "Instagram",
    "Facebook",
    "LinkedIn",
    "Google",
    "Cliente da Base",
    "Indicação",
    "Network",
    "Carteira Alfa"
];

const OPCOES_TEMPERATURA = ["Fria", "Morna", "Quente"];

const FORMAS_PAGAMENTO = [
    "Cartão de crédito",
    "Cartão de débito",
    "Dinheiro",
    "Boleto",
    "Transferência/Pix"
];

const CHECKLIST_VALIDACAO_VENDA = [
    "Emendas em geral",
    "Valores de instalação de LED",
    "Estruturas e fixações",
    "Ferragens (kit de porta de correr específico/diferente)",
    "Puxadores (está incluso no projeto o puxador desejado)",
    "Medidas do orçamento",
    "Cores de MDF",
    "Conferência de Itens do orçamento",
    "Itens saíram ou não do orçamento",
    "Precificação em itens problemáticos",
    "Porta Reflecta",
    "Espelho",
    "Tapeçaria",
    "Móveis curvos",
    "Cordas/Palha",
    "Brise",
    "Portas de passagem"
];

const MOTIVOS_PERDA_ORCAMENTO = [
    "Sem retorno do cliente",
    "Cliente não está no momento certo para fechar",
    "Preço",
    "Atendimento",
    "Nosso cliente não fechou com o cliente dele",
    "Não é uma boa oportunidade",
    "Falta de follow up",
    "Relacionamento maior com outra marcenaria",
    "Prazo"
];


const FASES_PADRAO_INICIAIS = [
    {
        slug: "estruturacao_proposta",
        titulo: "Estruturação da proposta",
        descricao: "Montagem inicial do orçamento",
        posicao_apos: null,
        fases_origem_permitidas: ["perdidos"],
        campos_form: [
            { label: "Você aprova essa estruturação?", tipo: "sim_nao" }
        ],
        gatilhos: [
            { campo: "Você aprova essa estruturação?", valor: "Sim", destino: "em_analise" }
        ]
    },
    {
        slug: "em_analise",
        titulo: "Em análise",
        descricao: "Conferência técnica e comercial",
        posicao_apos: "estruturacao_proposta",
        fases_origem_permitidas: ["estruturacao_proposta", "revisao_proposta"],
        campos_form: [
            { label: "Você aprova a estrutura do orçamento?", tipo: "sim_nao" },
            { label: "O que precisa ser revisado", tipo: "texto" }
        ],
        gatilhos: [
            { campo: "Você aprova a estrutura do orçamento?", valor: "Sim", destino: "envio_proposta" },
            { campo: "Você aprova a estrutura do orçamento?", valor: "Não", destino: "revisao_proposta" }
        ]
    },
    {
        slug: "revisao_proposta",
        titulo: "Revisão da proposta",
        descricao: "Ajustes solicitados na análise",
        posicao_apos: "em_analise",
        fases_origem_permitidas: ["em_analise", "validacao_venda"],
        campos_form: [
            { label: "Você aprova as alterações e revisões feitas no orçamento?", tipo: "sim_nao" }
        ],
        gatilhos: [
            { campo: "Você aprova as alterações e revisões feitas no orçamento?", valor: "Sim", destino: "em_analise" }
        ]
    },
    {
        slug: "envio_proposta",
        titulo: "Envio da proposta",
        descricao: "Proposta enviada ao cliente",
        posicao_apos: "revisao_proposta",
        fases_origem_permitidas: ["em_analise"],
        campos_form: [
            { label: "Você já enviou o PDF para o cliente?", tipo: "sim_nao" },
            { label: "Canal de envio", tipo: "texto" },
            { label: "Enviado para", tipo: "texto" }
        ],
        gatilhos: [
            { campo: "Você já enviou o PDF para o cliente?", valor: "Sim", destino: "alinhamento" }
        ]
    },
    {
        slug: "alinhamento",
        titulo: "Alinhamento",
        descricao: "Negociação de condições",
        posicao_apos: "envio_proposta",
        fases_origem_permitidas: ["envio_proposta"],
        campos_form: [
            { label: "O cliente concordou com as condições?", tipo: "sim_nao" },
            { label: "Condições de pagamento", tipo: "texto" },
            { label: "Parcelamento", tipo: "texto" },
            { label: "Detalhes", tipo: "texto" }
        ],
        gatilhos: [
            { campo: "O cliente concordou com as condições?", valor: "Sim", destino: "fechamento" }
        ]
    },
    {
        slug: "fechamento",
        titulo: "Fechamento",
        descricao: "Dados de entrega e medição",
        posicao_apos: "alinhamento",
        fases_origem_permitidas: ["alinhamento"],
        campos_form: [
            { label: "Finalizar fechamento e enviar para validação?", tipo: "sim_nao" },
            { label: "Data prevista para entrega do projeto", tipo: "data" },
            { label: "Previsão de medição - Piso/Forro", tipo: "data" },
            { label: "Previsão de medição - Bancadas", tipo: "data" },
            { label: "Reunião de onboarding deve acontecer?", tipo: "sim_nao" },
            { label: "Motivo Onboarding", tipo: "texto" },
            { label: "Receberá cronograma e relatórios", tipo: "texto" },
            { label: "Observação para produção", tipo: "texto" }
        ],
        gatilhos: [
            { campo: "Finalizar fechamento e enviar para validação?", valor: "Sim", destino: "validacao_venda" }
        ]
    },
    {
        slug: "validacao_venda",
        titulo: "Validação da venda",
        descricao: "Checklist final de conferência",
        posicao_apos: "fechamento",
        fases_origem_permitidas: ["fechamento"],
        campos_form: [
            { label: "Decisão da validação", tipo: "texto" },
            { label: "Checklist validado", tipo: "checkbox", opcoes: CHECKLIST_VALIDACAO_VENDA }
        ],
        gatilhos: [
            { campo: "Decisão da validação", valor: "Validar", destino: "ganhos" },
            { campo: "Decisão da validação", valor: "Invalidar", destino: "revisao_proposta" }
        ]
    },
    {
        slug: "ganhos",
        titulo: "Ganhos",
        descricao: "Propostas fechadas",
        posicao_apos: "validacao_venda",
        fases_origem_permitidas: ["validacao_venda"],
        campos_form: [],
        gatilhos: []
    },
    {
        slug: "perdidos",
        titulo: "Perdidos",
        descricao: "Propostas não fechadas",
        posicao_apos: "ganhos",
        fases_origem_permitidas: [
            "estruturacao_proposta",
            "em_analise",
            "revisao_proposta",
            "envio_proposta",
            "alinhamento",
            "fechamento",
            "validacao_venda",
            "ganhos"
        ],
        campos_form: [
            { label: "Motivo da perda", tipo: "checkbox", opcoes: MOTIVOS_PERDA_ORCAMENTO },
            { label: "Descreva mais sobre o motivo da perda", tipo: "texto" }
        ],
        gatilhos: []
    }
];



const estaVencido = (dataVencimento, status) => {
    const st = normalizeText(status).replace(/ /g, "_");
    if (!dataVencimento || st === "ganhos" || st === "perdidos") return false;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const venc = new Date(`${String(dataVencimento).slice(0, 10)}T23:59:59`);
    return venc < hoje;
};

const OBSERVACOES_PADRAO = `
Os internos dos móveis são considerados em MDF Branco Tx, exceto quando mencionados na descrição algo diferente. No caso de móveis em que o interno é aparente, como quando contém portas de vidro e portas vazadas, o interno é considerado o mesmo MDF externo.

Todas as ferragens (corrediças e dobradiças) são da marca HÄFELE com sistema de amortecimento, e no caso das gavetas, as corrediças são ocultas. Material em MDF. Caixaria interna de 15mm; Tamponamento de 30mm a 36mm e portas de 18mm. Canto 45° para os itens condizentes.

Quaisquer alterações nos materiais descritos nos itens, como escolhas diferentes de MDF, outras ferragens, alterações em estruturas metálicas, alterações em medidas, podem ocasionar mudança no valor total do projeto.

Atrasos nas liberações de medições podem gerar acréscimo no prazo final de entrega do projeto.
`.trim();

const obterCronogramaObservacoes = valorTotal => {

    const total =
        numberValue(valorTotal);

    if (total <= 50000) {

        return `60 Dias da assinatura
Assinatura em "D0"
Liberação de medição de pé direito - Forro/Piso em "D15"
Liberação de medição da marmoraria - Bancadas em "D30"`;

    }

    if (total <= 130000) {

        return `75 Dias da assinatura
Assinatura em "D0"
Liberação de medição de pé direito - Forro/Piso em "D15"
Liberação de medição da marmoraria - Bancadas em "D40"`;

    }

    return `90 Dias da assinatura
Assinatura em "D0"
Liberação de medição de pé direito - Forro/Piso em "D15"
Liberação de medição da marmoraria - Bancadas em "D50"`;

};

const gerarObservacoesPadrao = valorTotal => {

    return `${OBSERVACOES_PADRAO}

${obterCronogramaObservacoes(valorTotal)}`;

};

const obterTextoTempoRestante = (dataVencimento, status) => {
    const st = normalizeText(status).replace(/ /g, "_");
    if (!dataVencimento || st === "ganhos" || st === "perdidos") return null;

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const venc = new Date(`${String(dataVencimento).slice(0, 10)}T00:00:00`);
    const diffMs = venc.getTime() - hoje.getTime();
    const dias = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (dias < 0) {
        return `Vencido há ${Math.abs(dias)} ${Math.abs(dias) === 1 ? "dia" : "dias"}`;
    }
    if (dias === 0) {
        return "Vence hoje";
    }
    if (dias === 1) {
        return "Resta 1 dia";
    }
    return `Restam ${dias} dias`;
};


/*
=====================================================
HELPERS
=====================================================
*/

const createId = () => {

    if (
        typeof crypto !== "undefined" &&
        crypto.randomUUID
    ) {

        return crypto.randomUUID();

    }

    return (
        Date.now().toString() +
        Math.random()
            .toString(36)
            .slice(2)
    );

};


const numberValue = (
    value
) => {

    if (
        value === "" ||
        value === null ||
        value === undefined
    ) {

        return 0;

    }


    let raw =
        String(value)
            .trim();


    if (
        raw.includes(",")
    ) {

        raw =
            raw
                .replace(
                    /\./g,
                    ""
                )
                .replace(
                    ",",
                    "."
                );

    } else {

        raw =
            raw.replace(
                /[^0-9.-]/g,
                ""
            );

    }


    const parsed =
        Number(
            raw
        );


    return Number.isFinite(
        parsed
    )
        ? parsed
        : 0;

};


const money = (
    value
) =>
    new Intl.NumberFormat(
        "pt-BR",
        {
            style:
                "currency",

            currency:
                "BRL"
        }
    ).format(
        numberValue(
            value
        )
    );


const decimal = (
    value,
    digits = 4
) =>
    new Intl.NumberFormat(
        "pt-BR",
        {
            minimumFractionDigits:
                digits,

            maximumFractionDigits:
                digits
        }
    ).format(
        numberValue(
            value
        )
    );

const percentualExibicao = (
    value
) => {

    const percentual =
        numberValue(
            value
        ) * 100;

    return Number.isFinite(
        percentual
    )
        ? percentual
        : 0;

};

const normalizeText = (
    value = ""
) =>
    String(
        value
    )
        .normalize(
            "NFD"
        )
        .replace(
            /[\u0300-\u036f]/g,
            ""
        )
        .toLowerCase()
        .replace(
            /[×*]/g,
            "x"
        )
        .replace(
            /\s+/g,
            " "
        )
        .trim();


const getColorNumber = (
    value
) => {

    const match =
        String(
            value ?? ""
        ).match(
            /\d+/
        );


    return match
        ? Number(
              match[0]
          )
        : null;

};

const parseMoneyInput = value => {

    let raw =
        String(value ?? "")
            .trim()
            .replace(/[^\d,.-]/g, "");

    if (!raw) {
        return 0;
    }

    if (raw.includes(",")) {

        raw =
            raw
                .replace(/\./g, "")
                .replace(",", ".");

    }

    const parsed =
        Number(raw);

    return Number.isFinite(parsed)
        ? Math.max(0, parsed)
        : 0;
};

const obterDataVencimentoPadrao = () => {
    const data = new Date();

    data.setDate(data.getDate() + 7);

    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
};
/*
=====================================================
CAMPO DE BUSCA PARA LISTAS
=====================================================

Permite localizar itens e MDFs digitando o nome.
O valor salvo só muda quando a opção digitada
corresponde exatamente a uma opção da lista.
=====================================================
*/

const CampoBuscaLista = ({
    value,
    selectedLabel = "",
    options = [],
    onSelect,
    placeholder = "Digite para buscar...",
    listId,
    className = "orcamento-tabela-input"
}) => {

    const optionSelecionada =
        (options || []).find(
            option =>
                String(option?.value ?? "") ===
                String(value ?? "")
        );

    const labelAtual =
        selectedLabel ||
        optionSelecionada?.label ||
        "";

    const [texto, setTexto] = useState(
        labelAtual
    );

    useEffect(() => {
        setTexto(labelAtual);
    }, [labelAtual]);

    const selecionarPorTexto = event => {

        const novoTexto =
            event.target.value;

        setTexto(novoTexto);

        if (!novoTexto.trim()) {
            onSelect("");
            return;
        }

        const textoNormalizado =
            normalizeText(novoTexto);

        const encontrada =
            (options || []).find(
                option =>
                    normalizeText(
                        option?.label ?? ""
                    ) ===
                    textoNormalizado
            );

        if (encontrada) {
            onSelect(encontrada.value);
        }

    };

    const restaurarTexto = () => {

        const textoNormalizado =
            normalizeText(texto);

        const encontrada =
            (options || []).find(
                option =>
                    normalizeText(
                        option?.label ?? ""
                    ) ===
                    textoNormalizado
            );

        if (!encontrada) {
            setTexto(labelAtual);
        }

    };

    return (
        <>

            <input
                className={className}
                type="text"
                value={texto}
                placeholder={placeholder}
                list={listId}
                autoComplete="off"
                onChange={selecionarPorTexto}
                onBlur={restaurarTexto}
            />

            <datalist id={listId}>
                {(options || []).map(
                    option => (
                        <option
                            key={String(option.value)}
                            value={option.label}
                        />
                    )
                )}
            </datalist>

        </>
    );

};


/*
=====================================================
NOVO COMPLEMENTO
=====================================================
*/

const novoComplemento = () => ({

    id:
        createId(),

    item_id:
        "",

    item_nome:
        "",

    item_descricao:
        "",

    padrao_medicao:
        "",

    cor_complexidade_id:
        "",

    cor_complexidade_cor:
        "",

    cor_complexidade_nivel:
        "",

    valor_m2:
        0

});


/*
=====================================================
NOVO ITEM
=====================================================
*/

const novoItem = () => ({

    id:
        createId(),

    quantidade:
        1,
        m2_total_manual:
    null,

    valor_minimo_proposta_manual:
        null,

    nome_item:
        "",

    altura:
        "",

    largura:
        "",

    profundidade:
        "",

    comprimento:
        "",

    diametro:
        "",

    base_item_id:
        "",

    base_item_nome:
        "",

    base_item_descricao:
        "",

    padrao_medicao:
        "",

    mdf_id:
        "",

    mdf_nome:
        "",

    mdf_cor:
        "",

    cor_complexidade_id:
        "",

    cor_complexidade_cor:
        "",

    cor_complexidade_nivel:
        "",

    valor_m2:
        0,

    possui_complementos:
        false,

    complementos:
        [],

    desconto_adicional:
        0,

    possui_led:
        false,

    quantidade_led:
        0,

    possui_metalon:
        false,

    quantidade_metalon:
        0,

    /*
    =====================================================
    OVER DO ANALISTA
    =====================================================
    */

    over_analista_percentual:
        0.02,

    /*
    =====================================================
    RT DO ARQUITETO
    =====================================================
    */

    rt_arquiteto_percentual:
        0

});



/*
=====================================================
NOVO AMBIENTE
=====================================================
*/

const novoAmbiente = (
    nome = "Ambiente 1"
) => ({

    id:
        createId(),

    nome,

    itens:
        []

});


/*
=====================================================
CÁLCULO DO M²
=====================================================
*/

const calcularM2 = (
    item
) => {

    const padrao =
        normalizeText(
            item.padrao_medicao
        )
            .replace(
                /m²/g,
                ""
            )
            .replace(
                /m2/g,
                ""
            )
            .replace(
                /\(.*?\)/g,
                ""
            )
            .replace(
                /\s+/g,
                " "
            )
            .trim();


    const altura =
        numberValue(
            item.altura
        );


    const largura =
        numberValue(
            item.largura
        );


    const profundidade =
        numberValue(
            item.profundidade
        );


    const comprimento =
        numberValue(
            item.comprimento
        );


    const diametro =
        numberValue(
            item.diametro
        );


    if (
        padrao ===
        "altura x largura"
    ) {

        return (
            altura *
            largura
        );

    }


    if (
        padrao ===
        "largura x profundidade"
    ) {

        return (
            largura *
            profundidade
        );

    }


    if (
        padrao ===
        "altura x largura x profundidade"
    ) {

        return (
            altura *
            largura *
            profundidade
        );

    }


    if (
        padrao ===
        "comprimento x largura"
    ) {

        return (
            comprimento *
            largura
        );

    }


    if (
        padrao ===
        "comprimento x largura x altura"
    ) {

        return (
            comprimento *
            largura *
            altura
        );

    }


    if (
        padrao ===
        "largura"
    ) {

        return largura;

    }


    if (
        padrao ===
        "altura"
    ) {

        return altura;

    }


    if (
        padrao ===
        "comprimento"
    ) {

        return comprimento;

    }


    if (
        padrao ===
        "diametro"
    ) {

        return (
            Math.PI *
            Math.pow(
                diametro / 2,
                2
            )
        );

    }


    if (
        padrao ===
        "unidade"
    ) {

        return 1;

    }


    if (
        padrao ===
        "metro linear"
    ) {

        return 1;

    }


    return 0;

};


/*
=====================================================
CAMPO EXTRA DE COMPRIMENTO
=====================================================
*/

const precisaComprimento = (
    padrao
) => {

    const value =
        normalizeText(
            padrao
        );


    return (

        value ===
            "comprimento x largura" ||

        value ===
            "comprimento x largura x altura" ||

        value ===
            "comprimento"

    );

};


/*
=====================================================
CAMPO EXTRA DE DIÂMETRO
=====================================================
*/

const precisaDiametro = (
    padrao
) =>
    normalizeText(
        padrao
    ) ===
    "diametro";


/*
=====================================================
VALOR DO ITEM NA BASE
=====================================================
*/

const getValorBase = (
    registro
) => {

    if (
        !registro
    ) {

        return 0;

    }


    if (
        registro.usar_valor_manual
    ) {

        return numberValue(
            registro.valor_manual
        );

    }


    return numberValue(
        registro.valor_calculado
    );

};


/*
=====================================================
PÁGINA
=====================================================
*/

export default function TabelaOrcamento() {

    const navigate =
        useNavigate();

    const [searchParams, setSearchParams] =
        useSearchParams();

    const urlOrcamentoId =
        searchParams.get("orcamento");

    const urlVersaoId =
        searchParams.get("versao");

        

    const isEditor =
        searchParams.get("novo") === "1" ||
        Boolean(urlOrcamentoId);

    const [listaOrcamentos, setListaOrcamentos] =
        useState([]);

    const [carregandoLista, setCarregandoLista] =
        useState(false);

            const { role } = useAuth();
    const isAdminGeral = role === "Administrativo Geral";


        // =====================================================
// ARRASTE DO KANBAN
// =====================================================

const [orcamentoArrastadoId, setOrcamentoArrastadoId] =
    useState(null);

const [colunaEmDestaque, setColunaEmDestaque] =
    useState(null);

const [orcamentoMovendoId, setOrcamentoMovendoId] =
    useState(null);

    const [erroLista, setErroLista] =
        useState("");

const [avisoPersonalizado, setAvisoPersonalizado] =
    useState(null);

const [confirmacaoPersonalizada, setConfirmacaoPersonalizada] =
    useState(null);
const [confirmacaoExcluirOrcamento, setConfirmacaoExcluirOrcamento] = useState(null);
const [textoConfirmacaoExclusao, setTextoConfirmacaoExclusao] = useState("");

        const [pesquisaCliente, setPesquisaCliente] =
    useState("");

    const [abaPrincipalComercial, setAbaPrincipalComercial] = useState("kanban");


// Filtro de temperatura no Kanban
const [filtroTemperatura, setFiltroTemperatura] = useState("");
const [filtroVencimento, setFiltroVencimento] = useState(""); // "" | "vencidos" | "no_prazo"



// Cidades e Bairros cadastráveis
const [cidadesDisponiveis, setCidadesDisponiveis] = useState([]);
const [bairrosDisponiveis, setBairrosDisponiveis] = useState([]);

// Modal de Criação Inicial (abre ao clicar em "Novo orçamento")
const [modalNovoOrcamentoAberto, setModalNovoOrcamentoAberto] = useState(false);
const [dadosNovoOrcamento, setDadosNovoOrcamento] = useState({
    nome: "",
    cliente: "",
    vendedor_responsavel_id: "",
    arquiteto_empresa: "",
    perfil_cliente: "",
    referencia: "",
    caminho_cliente: "",
    cidade: "",
    bairro: "",
    temperatura: "Morna",
    data_vencimento: obterDataVencimentoPadrao()
});
const [arquitetoManualNovo, setArquitetoManualNovo] = useState(false);

// Modal de Formulário ao Mover Fase no Kanban
const [modalFase, setModalFase] = useState(null);
// Estrutura de modalFase: { orcamento, faseOrigem, faseDestino }
const [formFase, setFormFase] = useState({});

// Modal de Visualização/Edição de Card (Abas: info | historico | comentarios)
const [cardDetalhes, setCardDetalhes] = useState(null);
const [abaCardDetalhes, setAbaCardDetalhes] = useState("info");
const [historicoCard, setHistoricoCard] = useState([]);
const [novoComentarioCard, setNovoComentarioCard] = useState("");
const [carregandoHistorico, setCarregandoHistorico] = useState(false);
const [editandoHistoricoId, setEditandoHistoricoId] = useState(null);
const [dadosEdicaoHistorico, setDadosEdicaoHistorico] = useState({});
const [fasesCustomizadas, setFasesCustomizadas] = useState([]);
const [modalGerenciarFases, setModalGerenciarFases] = useState(false);
const [novaFaseForm, setNovaFaseForm] = useState({
    titulo: "",
    descricao: "",
    posicaoApos: "validacao_venda",
    fasesOrigem: ["validacao_venda"],
    campos: [{ label: "", tipo: "sim_nao" }],
    gatilhos: [{ campo: "", valor: "Sim", destino: "ganhos" }]
});

const [editandoFaseConfigId, setEditandoFaseConfigId] = useState(null);

const carregarFasesCustomizadas = async () => {
    const { data, error } = await supabase
        .from("orcamento_fases_config")
        .select("*")
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Erro ao carregar fases:", error);
        mostrarAviso(`Erro ao carregar fases: ${error.message}`);
        return;
    }

    const listaBanco = data || [];
    const slugsNoBanco = new Set(listaBanco.map(item => item.slug));

    const fasesPadraoFaltantes = FASES_PADRAO_INICIAIS.filter(
        fase => !slugsNoBanco.has(fase.slug)
    );

    if (fasesPadraoFaltantes.length > 0) {
        const { data: inseridas, error: errInsert } = await supabase
            .from("orcamento_fases_config")
            .upsert(fasesPadraoFaltantes, { onConflict: "slug", ignoreDuplicates: true })
            .select("*");

        if (errInsert) {
            console.error("Erro ao cadastrar fases padrão no banco:", errInsert);
            mostrarAviso(`Não foi possível registrar as fases padrão no banco: ${errInsert.message}`);
            setFasesCustomizadas(listaBanco);
            return;
        }

        // Busca novamente para garantir que todos os IDs venham preenchidos
        const { data: atualizadas } = await supabase
            .from("orcamento_fases_config")
            .select("*")
            .order("created_at", { ascending: true });

        setFasesCustomizadas(atualizadas || [...listaBanco, ...(inseridas || [])]);
        return;
    }

    setFasesCustomizadas(listaBanco);
};
useEffect(() => {
    carregarFasesCustomizadas();
}, []);



const carregarCidadesEBairros = async () => {
    const [resCidades, resBairros] = await Promise.all([
        supabase.from("orcamento_cidades").select("*").order("nome"),
        supabase.from("orcamento_bairros").select("*").order("nome")
    ]);
    if (resCidades.data) setCidadesDisponiveis(resCidades.data);
    if (resBairros.data) setBairrosDisponiveis(resBairros.data);
};

useEffect(() => {
    carregarCidadesEBairros();
}, []);

const formatarNomeLocal = (texto = "") => {
    const limpo = String(texto || "").trim().replace(/\s+/g, " ");
    if (!limpo) return "";
    const excecoes = new Set(["da", "de", "do", "das", "dos", "e"]);
    return limpo
        .toLowerCase()
        .split(" ")
        .map((palavra, index) =>
            index > 0 && excecoes.has(palavra)
                ? palavra
                : palavra.charAt(0).toUpperCase() + palavra.slice(1)
        )
        .join(" ");
};

const garantirCidadeEBairroNoBanco = async (cidadeNome, bairroNome) => {
    const cidadeNorm = normalizeText(cidadeNome);
    const bairroNorm = normalizeText(bairroNome);

    // Se já existir no banco (independente de maiúsculas/acentos), reaproveita o nome oficial já cadastrado
    const cidadeExistente = cidadesDisponiveis.find(
        item => normalizeText(item.nome) === cidadeNorm
    );
    const cidadeOficial = cidadeExistente
        ? cidadeExistente.nome
        : formatarNomeLocal(cidadeNome);

    if (cidadeOficial && !cidadeExistente) {
        await supabase.from("orcamento_cidades").insert({ nome: cidadeOficial });
    }

    const bairroExistente = bairrosDisponiveis.find(
        item =>
            normalizeText(item.cidade_nome) === normalizeText(cidadeOficial) &&
            normalizeText(item.nome) === bairroNorm
    );
    const bairroOficial = bairroExistente
        ? bairroExistente.nome
        : formatarNomeLocal(bairroNome);

    if (cidadeOficial && bairroOficial && !bairroExistente) {
        await supabase
            .from("orcamento_bairros")
            .insert({ cidade_nome: cidadeOficial, nome: bairroOficial });
    }

    await carregarCidadesEBairros();
    return { cidade: cidadeOficial, bairro: bairroOficial };
};

const sugestoesCidades = useMemo(() => {
    const mapa = new Map();
    [
        ...(cidadesDisponiveis || []).map(c => c.nome),
        ...(listaOrcamentos || []).map(o => o.cidade)
    ].forEach(nome => {
        const formatado = formatarNomeLocal(nome);
        const chave = normalizeText(formatado);
        if (chave && !mapa.has(chave)) {
            mapa.set(chave, formatado);
        }
    });
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}, [cidadesDisponiveis, listaOrcamentos]);

const sugestoesBairros = useMemo(() => {
    const mapa = new Map();
    [
        ...(bairrosDisponiveis || []).map(b => b.nome),
        ...(listaOrcamentos || []).map(o => o.bairro)
    ].forEach(nome => {
        const formatado = formatarNomeLocal(nome);
        const chave = normalizeText(formatado);
        if (chave && !mapa.has(chave)) {
            mapa.set(chave, formatado);
        }
    });
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}, [bairrosDisponiveis, listaOrcamentos]);

const mapaBairroParaCidade = useMemo(() => {
    const mapa = new Map();

    // 1. Primeiro olha para a tabela oficial orcamento_bairros
    (bairrosDisponiveis || []).forEach(b => {
        const bairroNorm = normalizeText(b.nome);
        const cidadeFmt = formatarNomeLocal(b.cidade_nome);
        if (bairroNorm && cidadeFmt && !mapa.has(bairroNorm)) {
            mapa.set(bairroNorm, cidadeFmt);
        }
    });

    // 2. Depois complementa com associações já salvas nos orçamentos
    (listaOrcamentos || []).forEach(o => {
        const bairroNorm = normalizeText(o.bairro);
        const cidadeFmt = formatarNomeLocal(o.cidade);
        if (bairroNorm && cidadeFmt && !mapa.has(bairroNorm)) {
            mapa.set(bairroNorm, cidadeFmt);
        }
    });

    return mapa;
}, [bairrosDisponiveis, listaOrcamentos]);


// Renova automaticamente o vencimento para +7 dias no banco sempre que houver qualquer alteração no card
const renovarVencimentoNoBanco = async (idOrcamento) => {
    if (!idOrcamento) return;
    const novaData = obterDataVencimentoPadrao();
    await supabase
        .from("orcamentos")
        .update({ data_vencimento: `${novaData}T23:59:59` })
        .eq("id", idOrcamento);
};

    const [salvando, setSalvando] =
        useState(false);

        const [atualizandoStatus, setAtualizandoStatus] =
    useState(false);

    const [orcamentoId, setOrcamentoId] =
        useState(urlOrcamentoId || "");

    const [versaoId, setVersaoId] =
        useState(urlVersaoId || "");

        const orcamentoAtualId =
    String(
        orcamentoId ||
        urlOrcamentoId ||
        ""
    ).trim();

    const [versaoAtual, setVersaoAtual] =
        useState(0);

    const [versoesOrcamento, setVersoesOrcamento] =
        useState([]);

const [multiplicador, setMultiplicador] =
    useState(1);

    const [
    valorFinalDesejado,
    setValorFinalDesejado
] = useState("");

const [
    overFinalAplicado,
    setOverFinalAplicado
] = useState(false);

const [
    campoMoedaFocado,
    setCampoMoedaFocado
] = useState("");

// Evita aplicar duas vezes o mesmo ajuste durante efeitos repetidos em desenvolvimento.
const precosProcessadosNovosItensRef = useRef(new Map());


const mostrarAviso = (mensagem, tipo = "erro") => {
    setAvisoPersonalizado({
        mensagem,
        tipo
    });
};

const pedirConfirmacao = ({
    mensagem,
    onConfirmar
}) => {
    setConfirmacaoPersonalizada({
        mensagem,
        onConfirmar
    });
};

const obterUsuarioLogadoInfo = async () => {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) return { id: null, nome: "Usuário do sistema" };

    const encontrado = usuariosResponsaveis.find(u => String(u.id) === String(user.id));
    const nome =
        encontrado?.nome ||
        encontrado?.username ||
        user.user_metadata?.nome ||
        user.user_metadata?.username ||
        user.email ||
        "Usuário";

    return { id: user.id, nome };
};

const salvarEdicaoHistoricoFase = async (registroId) => {
    if (!registroId || !cardDetalhes?.id) return;

    const autor = await obterUsuarioLogadoInfo();

    const { error } = await supabase
        .from("orcamento_historico_fases")
        .update({
            dados_preenchidos: dadosEdicaoHistorico,
            autor_nome: `${autor.nome} (editado)`,
            created_at: new Date().toISOString()
        })
        .eq("id", registroId);

    if (error) {
        mostrarAviso(error.message || "Erro ao salvar alterações da fase.");
        return;
    }

    await renovarVencimentoNoBanco(cardDetalhes.id);

    const { data } = await supabase
        .from("orcamento_historico_fases")
        .select("*")
        .eq("orcamento_id", cardDetalhes.id)
        .order("created_at", { ascending: false });

    setHistoricoCard(data || []);
    setEditandoHistoricoId(null);
    setDadosEdicaoHistorico({});
    await carregarListaOrcamentos();
    mostrarAviso("Informações da fase atualizadas com sucesso.", "sucesso");
};

const salvarFormularioFasePeloCard = async (faseKey, registroExistenteId = null) => {
    if (!cardDetalhes?.id) return;

    const autor = await obterUsuarioLogadoInfo();
    const faseTitulo = statusLabel(faseKey);

    let proximaFase = null;
    let tipoRegistro = "formulario_fase";
    let destaqueVermelho = false;
    let comentarioAutomatico = null;

        // Validações específicas obrigatórias
    if (faseKey === "em_analise") {
        const aprova = dadosEdicaoHistorico["Você aprova a estrutura do orçamento?"];
        if (aprova === "Não") {
            const motivo = String(dadosEdicaoHistorico["O que precisa ser revisado"] || "").trim();
            if (!motivo) {
                mostrarAviso("Informe o que precisa ser revisado.");
                return;
            }
            tipoRegistro = "revisao";
            destaqueVermelho = true;
            comentarioAutomatico = motivo;
        }
    }

    if (faseKey === "validacao_venda" && dadosEdicaoHistorico["Decisão da validação"] === "Invalidar") {
        tipoRegistro = "revisao";
        destaqueVermelho = true;
        comentarioAutomatico = "Venda invalidada na Validação da venda. Retornado para revisão.";
    }

    if (faseKey === "perdidos") {
        const motivoStr = String(dadosEdicaoHistorico["Motivo da perda"] || "").trim();
        if (!motivoStr || motivoStr === "Nenhum") {
            mostrarAviso("Selecione pelo menos um motivo da perda.");
            return;
        }
        destaqueVermelho = true;
    }

       // Executa os gatilhos APENAS se estiver salvando a fase atual do card
    const ehFaseAtualDoCard = faseKey === statusValue(cardDetalhes.status);
    const faseConfigAtual = fasesCustomizadas.find(fc => fc.slug === faseKey);
    if (ehFaseAtualDoCard && faseConfigAtual && Array.isArray(faseConfigAtual.gatilhos)) {

        for (const gatilho of faseConfigAtual.gatilhos) {
            if (!gatilho.campo || !gatilho.destino) continue;
            const resp = String(dadosEdicaoHistorico[gatilho.campo] ?? "").trim();
            const campoDef = faseConfigAtual.campos_form?.find(
                c => c.label?.trim() === gatilho.campo
            );

            if (campoDef?.tipo === "checkbox") {
                const marcadas = resp && resp !== "Nenhum"
                    ? resp.split(",").map(item => normalizeText(item))
                    : [];
                if (marcadas.includes(normalizeText(gatilho.valor))) {
                    proximaFase = gatilho.destino;
                    break;
                }
            } else if (resp && normalizeText(resp) === normalizeText(gatilho.valor)) {
                proximaFase = gatilho.destino;
                break;
            }
        }
    }

   



    if (registroExistenteId) {
        const { error } = await supabase
            .from("orcamento_historico_fases")
            .update({
                dados_preenchidos: dadosEdicaoHistorico,
                tipo: tipoRegistro,
                destaque_vermelho: destaqueVermelho,
                comentario: comentarioAutomatico,
                autor_nome: `${autor.nome} (editado)`,
                created_at: new Date().toISOString()
            })
            .eq("id", registroExistenteId);

        if (error) {
            mostrarAviso(error.message || "Erro ao salvar alterações da fase.");
            return;
        }
    } else {
        const { error } = await supabase
            .from("orcamento_historico_fases")
            .insert({
                orcamento_id: cardDetalhes.id,
                fase_origem: faseTitulo,
                fase_destino: faseTitulo,
                tipo: tipoRegistro,
                destaque_vermelho: destaqueVermelho,
                comentario: comentarioAutomatico,
                dados_preenchidos: dadosEdicaoHistorico,
                created_by: autor.id,
                autor_nome: autor.nome
            });

        if (error) {
            mostrarAviso(error.message || "Erro ao salvar formulário da fase.");
            return;
        }
    }

    const novaDataVencimento = obterDataVencimentoPadrao();
    const updateOrcamento = {
        data_vencimento: `${novaDataVencimento}T23:59:59`
    };

    if (proximaFase) {
        updateOrcamento.status = proximaFase;
    }

    await supabase
        .from("orcamentos")
        .update(updateOrcamento)
        .eq("id", cardDetalhes.id);

    if (proximaFase) {
        setCardDetalhes(prev => prev ? ({ ...prev, status: proximaFase, data_vencimento: novaDataVencimento }) : null);
    }

    if (proximaFase && proximaFase !== faseKey) {
        await supabase.from("orcamento_historico_fases").insert({
            orcamento_id: cardDetalhes.id,
            fase_origem: faseTitulo,
            fase_destino: statusLabel(proximaFase),
            tipo: tipoRegistro,
            destaque_vermelho: destaqueVermelho,
            comentario: null,
            dados_preenchidos: {},
            created_by: autor.id,
            autor_nome: autor.nome
        });
    }

    const { data } = await supabase
        .from("orcamento_historico_fases")
        .select("*")
        .eq("orcamento_id", cardDetalhes.id)
        .order("created_at", { ascending: false });

    setHistoricoCard(data || []);
    setEditandoHistoricoId(null);
    setDadosEdicaoHistorico({});
    await carregarListaOrcamentos();

    if (proximaFase) {
        mostrarAviso(`Formulário salvo e card movido para "${statusLabel(proximaFase)}"!`, "sucesso");
    } else {
        mostrarAviso(`Formulário da fase "${faseTitulo}" salvo com sucesso.`, "sucesso");
    }
};


    /*
    =================================================
    DADOS DO ORÇAMENTO
    =================================================
    */

  const [
    orcamento,
    setOrcamento
] = useState({

    nome: "",

    cliente: "",

   

    vendedor_responsavel_id: "",

    arquiteto_empresa: "",

    status: "rascunho",

        perfil_cliente: "",

    referencia: "",

    caminho_cliente: "",

    temperatura: "",

    data_vencimento: obterDataVencimentoPadrao(),

    observacoes:
        gerarObservacoesPadrao(0)

});

// Guarda o último status confirmado no banco de dados.
// A próxima etapa só poderá ser liberada depois de salvar.
const [statusSalvo, setStatusSalvo] = useState("rascunho");
    /*
    =================================================
    AMBIENTES
    =================================================
    */

    const [
        ambientes,
        setAmbientes
    ] = useState([
        novoAmbiente()
    ]);


    /*
    =================================================
    ITENS ATIVOS
    =================================================
    */

    const [
        itensBase,
        setItensBase
    ] = useState([]);


    /*
    =================================================
    ITENS INATIVOS / COMPLEMENTOS
    =================================================
    */

    const [
        itensComplementares,
        setItensComplementares
    ] = useState([]);


    /*
    =================================================
    VALORES / COR / COMPLEXIDADE
    =================================================
    */

    const [
        valoresBase,
        setValoresBase
    ] = useState([]);
/*
=================================================
VALORES DOS COMPLEMENTOS
=================================================

Guarda as combinações de cor + complexidade
de cada item que estiver sendo usado como
complemento.

Chave:
ID DO ITEM DO COMPLEMENTO
=================================================
*/

const [
    valoresComplementos,
    setValoresComplementos
] = useState({});

    /*
    =================================================
    MDF
    =================================================
    */

    const [
        mdfs,
        setMdfs
    ] = useState([]);


    /*
    =================================================
    LOADING
    =================================================
    */

    const [
        carregandoBase,
        setCarregandoBase
    ] = useState(true);


    /*
    =================================================
    ERRO
    =================================================
    */

    const [
        erroBase,
        setErroBase
    ] = useState("");

   /*
=====================================================
USUÁRIOS — ARQUITETOS / PARCEIROS
=====================================================
*/

const [
    arquitetosParceiros,
    setArquitetosParceiros
] = useState([]);

const [
    carregandoArquitetos,
    setCarregandoArquitetos
] = useState(false);

const [
    arquitetoManual,
    setArquitetoManual
] = useState(false);

/*
=====================================================
USUÁRIOS — ASSISTENTES / VENDEDORES
ROLE 1 OU ROLE 2
=====================================================
*/

const [
    usuariosResponsaveis,
    setUsuariosResponsaveis
] = useState([]);

const [
    carregandoResponsaveis,
    setCarregandoResponsaveis
] = useState(false);

/*
=====================================================
CARREGAR USUÁRIOS DAS ROLES 1 E 2
=====================================================
*/

useEffect(() => {

    let ativo = true;

    const carregarResponsaveis = async () => {

        try {

            setCarregandoResponsaveis(true);

            const {
                data,
                error
            } = await supabase.functions.invoke(
                "admin-users",
                {
                    body: {
                        action: "list_responsaveis"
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

            const usuarios =
                Array.isArray(data?.users)
                    ? data.users
                    : [];

            const filtrados =
                usuarios.filter(
                    usuario =>
                        [1, 2].includes(
                            Number(usuario.role_id)
                        )
                );

            if (ativo) {

                setUsuariosResponsaveis(
                    filtrados
                );

            }

        } catch (error) {

            console.error(
                "Erro ao carregar usuários responsáveis:",
                error
            );

            if (ativo) {

                setUsuariosResponsaveis([]);

            }

        } finally {

            if (ativo) {

                setCarregandoResponsaveis(
                    false
                );

            }

        }

    };

    carregarResponsaveis();

    return () => {

        ativo = false;

    };

}, []);

const nomeUsuarioResponsavel = userId => {

    if (!userId) {
        return "—";
    }

    const usuario =
        usuariosResponsaveis.find(
            item =>
                String(item.id) ===
                String(userId)
        );

    if (!usuario) {
        return "Usuário";
    }

    return (
        usuario.nome ||
        usuario.username ||
        usuario.email ||
        "Usuário"
    );

};
/*
=====================================================
SCROLL HORIZONTAL DA TABELA
=====================================================
*/

/*
    A tabela possui um scroll próprio por ambiente.
    A barra superior de cada ambiente é sincronizada
    exclusivamente com a tabela daquele mesmo ambiente.
*/

    /*
    =================================================
    RASCUNHO
    =================================================
    */

    const [
        rascunhoCarregado,
        setRascunhoCarregado
    ] = useState(false);

    const estadoHidratadoRef = useRef(false);


    /*
    =================================================
    CARREGAR BASE
    =================================================
    */

    useEffect(
        () => {

            let ativo =
                true;


            const carregarBase =
                async () => {

                    try {

                        setErroBase(
                            ""
                        );

                        /*
                        =====================================================
                        PRIMEIRO: CACHE EM MEMÓRIA / SESSIONSTORAGE
                        =====================================================
                        */

                        const cache =
                            baseRuntimeCache ||
                            readBaseStorageCache();

                        if (
                            cache &&
                            Array.isArray(cache.itensAtivos) &&
                            Array.isArray(cache.itensInativos) &&
                            Array.isArray(cache.valores) &&
                            Array.isArray(cache.mdfs)
                        ) {

                            baseRuntimeCache = cache;

                            if (!ativo) {
                                return;
                            }

                            setItensBase(
                                cache.itensAtivos
                            );

                            setItensComplementares(
                                cache.itensInativos
                            );

                            setValoresBase(
                                cache.valores
                            );

                            setMdfs(
                                cache.mdfs
                            );

                            setCarregandoBase(
                                false
                            );

                            return;

                        }

                        setCarregandoBase(
                            true
                        );

                        let promessaBase =
                            baseRuntimePromise;

                        if (!promessaBase) {

                            promessaBase =
                                Promise.all([


                                supabase
                                    .from(
                                        "tabela_preco_itens"
                                    )
                                    .select(
                                        [
                                            "id",
                                            "nome",
                                            "descricao",
                                            "padrao_medicao",
                                            "ativo"
                                        ].join(",")
                                    )
                                    .eq(
                                        "ativo",
                                        true
                                    )
                                    .order(
                                        "nome",
                                        {
                                            ascending:
                                                true
                                        }
                                    ),


                                supabase
                                    .from(
                                        "tabela_preco_itens"
                                    )
                                    .select(
                                        [
                                            "id",
                                            "nome",
                                            "descricao",
                                            "padrao_medicao",
                                            "ativo"
                                        ].join(",")
                                    )
                                    .eq(
                                        "ativo",
                                        false
                                    )
                                    .order(
                                        "nome",
                                        {
                                            ascending:
                                                true
                                        }
                                    ),


                                supabase
                                    .from(
                                        "tabela_preco_valores"
                                    )
                                    .select(
                                        [
                                            "id",
                                            "item_id",
                                            "cor",
                                            "complexidade",
                                            "formula",
                                            "valor_calculado",
                                            "valor_manual",
                                            "usar_valor_manual",
                                            "ativo"
                                        ].join(",")
                                    )
                                    .eq(
                                        "ativo",
                                        true
                                    )
                                    .order(
                                        "item_id",
                                        {
                                            ascending:
                                                true
                                        }
                                    )
                                    .order(
                                        "cor",
                                        {
                                            ascending:
                                                true
                                        }
                                    )
                                    .order(
                                        "complexidade",
                                        {
                                            ascending:
                                                true
                                        }
                                    ),


                                supabase
                                    .from(
                                        "mdfs"
                                    )
                                    .select(
                                        [
                                            "id",
                                            "nome",
                                            "preco_m2",
                                            "fora_preco_mdf",
                                            "cor"
                                        ].join(",")
                                    )
                                    .order(
                                        "nome",
                                        {
                                            ascending:
                                                true
                                        }
                                    )

                            ]);

                            baseRuntimePromise =
                                promessaBase;

                        }

                        let resultadoBase;

                        try {

                            resultadoBase =
                                await promessaBase;

                        } finally {

                            if (
                                baseRuntimePromise ===
                                promessaBase
                            ) {

                                baseRuntimePromise =
                                    null;

                            }

                        }

                        if (!Array.isArray(resultadoBase)) {

                            throw new Error(
                                "Não foi possível carregar a base do orçamento. O resultado retornado não é válido."
                            );

                        }

                        const [
                            itensAtivosResult,
                            itensInativosResult,
                            valoresResult,
                            mdfsResult
                        ] = resultadoBase;


                        if (
                            itensAtivosResult.error
                        ) {

                            throw (
                                itensAtivosResult.error
                            );

                        }


                        if (
                            itensInativosResult.error
                        ) {

                            throw (
                                itensInativosResult.error
                            );

                        }


                        if (
                            valoresResult.error
                        ) {

                            throw (
                                valoresResult.error
                            );

                        }


                        if (
                            mdfsResult.error
                        ) {

                            throw (
                                mdfsResult.error
                            );

                        }


                        if (
                            !ativo
                        ) {

                            return;

                        }


                        const dadosBase = {
                            itensAtivos:
                                itensAtivosResult.data || [],
                            itensInativos:
                                itensInativosResult.data || [],
                            valores:
                                valoresResult.data || [],
                            mdfs:
                                mdfsResult.data || []
                        };

                        baseRuntimeCache = {
                            timestamp: Date.now(),
                            ...dadosBase
                        };

                        writeBaseStorageCache(
                            dadosBase
                        );

                        setItensBase(
                            dadosBase.itensAtivos
                        );

                        setItensComplementares(
                            dadosBase.itensInativos
                        );

                        setValoresBase(
                            dadosBase.valores
                        );

                        setMdfs(
                            dadosBase.mdfs
                        );


                    } catch (
                        error
                    ) {

                        console.error(
                            "Erro ao carregar base do orçamento:",
                            error
                        );


                        if (
                            ativo
                        ) {

                            setErroBase(
                                error.message ||
                                "Não foi possível carregar a base do orçamento."
                            );

                        }

                    } finally {

                        if (
                            ativo
                        ) {

                            setCarregandoBase(
                                false
                            );

                        }

                    }

                };


            carregarBase();


            return () => {

                ativo =
                    false;

            };

       

        },
        []
    );
   
    useEffect(() => {
    if (!isEditor) return;

    const avisarAntesDeSair = event => {
        event.preventDefault();
        event.returnValue = "";
    };

    window.addEventListener(
        "beforeunload",
        avisarAntesDeSair
    );

    return () => {
        window.removeEventListener(
            "beforeunload",
            avisarAntesDeSair
        );
    };
}, [isEditor]);
/*
=====================================================
CARREGAR ARQUITETOS / PARCEIROS
ROLE 6 = PARCEIRO
=====================================================
*/

useEffect(() => {

    let ativo = true;

    const carregarArquitetosParceiros =
        async () => {

            try {

                if (
                    Array.isArray(arquitetosRuntimeCache)
                ) {

                    setArquitetosParceiros(
                        arquitetosRuntimeCache
                    );

                    setCarregandoArquitetos(
                        false
                    );

                    return;

                }

                setCarregandoArquitetos(
                    true
                );

                if (arquitetosRuntimePromise) {

                    const parceiros =
                        await arquitetosRuntimePromise;

                    if (ativo) {
                        setArquitetosParceiros(
                            parceiros
                        );
                    }

                    return;

                }

                arquitetosRuntimePromise =
                    (async () => {

                        const {
                            data,
                            error
                        } =
                            await supabase.functions.invoke(
                                "admin-users",
                                {
                                    body: {
                                        action: "list"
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

                        const usuarios =
                            Array.isArray(
                                data?.users
                            )
                                ? data.users
                                : [];

                        return usuarios.filter(
                            usuario =>
                                Number(
                                    usuario.role_id
                                ) === 6
                        );

                    })();

                const parceiros =
                    await arquitetosRuntimePromise;

                arquitetosRuntimeCache =
                    parceiros || [];

                if (ativo) {
                    setArquitetosParceiros(
                        arquitetosRuntimeCache
                    );
                }

            } catch (error) {

                console.error(
                    "Erro ao carregar arquitetos parceiros:",
                    error
                );

                if (ativo) {
                    setArquitetosParceiros([]);
                }

            } finally {

                arquitetosRuntimePromise = null;

                if (ativo) {
                    setCarregandoArquitetos(false);
                }

            }

        };

    carregarArquitetosParceiros();

    return () => {
        ativo = false;
    };

}, []);
    /*
=================================================
RECUPERAR ESTADO DA SESSÃO
=================================================

A sessão tem prioridade quando o usuário retorna para
o mesmo orçamento e a mesma versão, evitando que uma
leitura do banco substitua alterações ainda não salvas.
=================================================
*/

useEffect(() => {

    estadoHidratadoRef.current = false;

    if (!isEditor) {
        setRascunhoCarregado(true);
        return;
    }

    try {

        const chaveSessao =
            getSessionStateKey(
                urlOrcamentoId,
                urlVersaoId || ""
            );

        let salvo =
            sessionStorage.getItem(
                chaveSessao
            );

        /*
        Quando a URL não informa a versão, encontra o estado
        mais recente dessa mesma cotação.
        */
        if (
            !salvo &&
            urlOrcamentoId &&
            !urlVersaoId
        ) {

            const prefixo =
                `${SESSION_STATE_KEY}:${String(
                    urlOrcamentoId
                ).trim()}:`;

            const candidatos = [];

            for (
                let indice = 0;
                indice < sessionStorage.length;
                indice += 1
            ) {

                const chave =
                    sessionStorage.key(indice);

                if (
                    chave &&
                    chave.startsWith(prefixo)
                ) {
                    candidatos.push(chave);
                }

            }

            candidatos.sort();

            for (
                let indice = candidatos.length - 1;
                indice >= 0;
                indice -= 1
            ) {

                const candidato =
                    sessionStorage.getItem(
                        candidatos[indice]
                    );

                if (candidato) {
                    salvo = candidato;
                    break;
                }

            }

        }

        /*
        Compatibilidade com a versão anterior, que usava
        uma única chave global.
        */
        if (!salvo) {
            salvo =
                sessionStorage.getItem(
                    SESSION_STATE_KEY
                );
        }

        if (!salvo) {
            setRascunhoCarregado(true);
            return;
        }

        const dados =
            JSON.parse(salvo);

        const mesmaTela =
            String(dados.orcamentoId || "") ===
                String(urlOrcamentoId || "") &&
            (
                !urlVersaoId ||
                !dados.versaoId ||
                String(dados.versaoId || "") ===
                    String(urlVersaoId || "")
            );

        if (!mesmaTela) {
            setRascunhoCarregado(true);
            return;
        }

        if (dados.orcamento) {
            setOrcamento(
                atual => ({
                    ...atual,
                    ...dados.orcamento
                })
            );
        }

        if (Array.isArray(dados.ambientes)) {
            setAmbientes(
                dados.ambientes.length > 0
                    ? dados.ambientes
                    : [novoAmbiente()]
            );
        }

        if (dados.versaoId) {
            setVersaoId(
                dados.versaoId
            );
        }

        if (dados.versaoAtual !== undefined) {
            setVersaoAtual(
                Number(dados.versaoAtual) || 0
            );
        }

        if (Array.isArray(dados.versoesOrcamento)) {
            setVersoesOrcamento(
                dados.versoesOrcamento
            );
        }

        if (
            [1, 1.1, 1.2, 1.3, 1.5].includes(
                Number(dados.multiplicador)
            )
        ) {
            setMultiplicador(
                Number(dados.multiplicador)
            );
        }

        if (dados.valorFinalDesejado !== undefined) {
            const somaNovosItensLegados = (dados.ambientes || []).reduce(
                (total, ambiente) =>
                    total + (ambiente.itens || []).reduce(
                        (subtotal, item) =>
                            subtotal + (
                                item.over_final_novo
                                    ? Math.max(0, numberValue(item.over_final_preco_contabilizado))
                                    : 0
                            ),
                        0
                    ),
                0
            );

            // Estados anteriores ao v6 armazenavam o total atualizado
            // dentro do campo original. Recuperamos o valor-base 1 vez.
            const valorBaseRestaurado = dados.overFinalSeparadoV2
                ? numberValue(dados.valorFinalDesejado)
                : Math.max(
                    0,
                    numberValue(dados.valorFinalDesejado) - somaNovosItensLegados
                );

            setValorFinalDesejado(
                String(valorBaseRestaurado)
            );
        }

        if (dados.overFinalAplicado !== undefined) {
            setOverFinalAplicado(
                Boolean(dados.overFinalAplicado)
            );
        }

        if (dados.arquitetoManual !== undefined) {
            setArquitetoManual(
                Boolean(dados.arquitetoManual)
            );
        }

        estadoHidratadoRef.current = true;

    } catch (error) {

        console.error(
            "Erro ao recuperar estado da sessão:",
            error
        );

    } finally {
        setRascunhoCarregado(true);
    }

}, [
    isEditor,
    urlOrcamentoId,
    urlVersaoId
]);

/*
=================================================
SALVAR ESTADO DA SESSÃO AUTOMATICAMENTE
=================================================
*/

useEffect(
    () => {

        if (
            !rascunhoCarregado ||
            !isEditor
        ) {

            return;

        }

        try {

            const chaveSessao =
                getSessionStateKey(
                    orcamentoId,
                    versaoId
                );

            sessionStorage.setItem(
                chaveSessao,
                JSON.stringify({
                    orcamentoId:
                        orcamentoId || "",

                    versaoId:
                        versaoId || "",

                    versaoAtual,

                    versoesOrcamento,

                    orcamento,

                    ambientes,

                    multiplicador,

                    valorFinalDesejado,

                    overFinalSeparadoV2: true,

                    overFinalAplicado,

                    arquitetoManual,

                    versaoAtual,

                    versaoId,

                    versoesOrcamento,

                    atualizadoEm:
                        Date.now()
                })
            );

            /*
            =================================================
            TAMBÉM MANTÉM O RASCUNHO LOCAL EXISTENTE
            =================================================
            */

            localStorage.setItem(
                DRAFT_STORAGE_KEY,
                JSON.stringify({

                    orcamento,

                    ambientes,

                    multiplicador,

                    valorFinalDesejado,

                    overFinalSeparadoV2: true,

                    overFinalAplicado,

                    arquitetoManual

                })
            );

        } catch (
            error
        ) {

            console.error(
                "Erro ao salvar estado da sessão:",
                error
            );

        }

    },
    [
        isEditor,
        orcamentoId,
        versaoId,
        orcamento,
        ambientes,
        multiplicador,
        rascunhoCarregado,
        valorFinalDesejado,
        overFinalAplicado,
        arquitetoManual,
        versaoAtual,
        versaoId,
        versoesOrcamento
    ]
);

/*
=================================================
SALVAR / RESTAURAR POSIÇÃO DA TELA
=================================================
*/
useEffect(() => {

    if (!isEditor) {
        return;
    }

    const getScrollContainer = () =>
        document.querySelector(
            ".admin__content"
        );

    const salvarScroll = () => {

        try {

            const container =
                getScrollContainer();

            if (!container) {
                return;
            }

            sessionStorage.setItem(
                getScrollStateKey(
                    orcamentoId,
                    versaoId
                ),
                JSON.stringify({
                    orcamentoId:
                        orcamentoId || "",

                    versaoId:
                        versaoId || "",

                    scrollTop:
                        container.scrollTop || 0,

                    atualizadoEm:
                        Date.now()
                })
            );

        } catch (error) {

            console.error(
                "Erro ao salvar posição da tela:",
                error
            );

        }

    };

    const onScroll = () => {
        salvarScroll();
    };

    const onVisibilityChange = () => {

        if (
            document.visibilityState ===
            "hidden"
        ) {
            salvarScroll();
        }

    };

    const container =
        getScrollContainer();

    if (container) {

        container.addEventListener(
            "scroll",
            onScroll,
            {
                passive: true
            }
        );

    }

    window.addEventListener(
        "pagehide",
        salvarScroll
    );

    window.addEventListener(
        "blur",
        salvarScroll
    );

    document.addEventListener(
        "visibilitychange",
        onVisibilityChange
    );

    return () => {

        if (container) {

            container.removeEventListener(
                "scroll",
                onScroll
            );

        }

        window.removeEventListener(
            "pagehide",
            salvarScroll
        );

        window.removeEventListener(
            "blur",
            salvarScroll
        );

        document.removeEventListener(
            "visibilitychange",
            onVisibilityChange
        );

    };

}, [
    isEditor,
    orcamentoId,
    versaoId
]);


/*
=================================================
RESTAURAR POSIÇÃO DA TELA
=================================================
*/
useEffect(() => {

    if (
        !isEditor ||
        !rascunhoCarregado
    ) {
        return;
    }

    let ativo = true;
    let tentativas = 0;

    const MAX_TENTATIVAS = 60;

    const tentarRestaurar = () => {

        if (!ativo) {
            return;
        }

        try {

            const container =
                document.querySelector(
                    ".admin__content"
                );

            if (!container) {

                if (
                    tentativas <
                    MAX_TENTATIVAS
                ) {

                    tentativas++;

                    requestAnimationFrame(
                        tentarRestaurar
                    );

                }

                return;
            }

            const salvo =
                sessionStorage.getItem(
                    getScrollStateKey(
                        orcamentoId,
                        versaoId
                    )
                ) ||
                sessionStorage.getItem(
                    SESSION_SCROLL_KEY
                );

            if (!salvo) {
                return;
            }

            const dados =
                JSON.parse(
                    salvo
                );

            const mesmaTela =
                String(
                    dados.orcamentoId || ""
                ) ===
                String(
                    orcamentoId || ""
                ) &&
                String(
                    dados.versaoId || ""
                ) ===
                String(
                    versaoId || ""
                );

            if (!mesmaTela) {
                return;
            }

            const scrollTop =
                Number(
                    dados.scrollTop
                ) || 0;

            if (scrollTop <= 0) {
                return;
            }

            const maxScroll =
                Math.max(
                    0,
                    container.scrollHeight -
                    container.clientHeight
                );

            /*
            O conteúdo ainda está sendo renderizado.
            Espera até existir altura suficiente.
            */
            if (
                maxScroll <
                    scrollTop &&
                tentativas <
                    MAX_TENTATIVAS
            ) {

                tentativas++;

                requestAnimationFrame(
                    tentarRestaurar
                );

                return;
            }

            container.scrollTop =
                Math.min(
                    scrollTop,
                    maxScroll
                );

        } catch (error) {

            console.error(
                "Erro ao restaurar posição da tela:",
                error
            );

        }

    };

    requestAnimationFrame(() => {

        requestAnimationFrame(() => {

            requestAnimationFrame(
                tentarRestaurar
            );

        });

    });

    return () => {

        ativo = false;

    };

}, [
    isEditor,
    rascunhoCarregado,
    orcamentoId,
    versaoId
]);
/*
=====================================================
SCROLL HORIZONTAL SUPERIOR — POR AMBIENTE
=====================================================
*/

useEffect(() => {

    const atualizarLargurasBarras =
        () => {

            const ambientesElements =
                document.querySelectorAll(
                    ".orcamento-ambiente"
                );

            ambientesElements.forEach(
                ambienteElement => {

                    const tabelaWrapper =
                        ambienteElement.querySelector(
                            ".orcamento-tabela-wrapper"
                        );

                    const barraConteudo =
                        ambienteElement.querySelector(
                            ".orcamento-scroll-superior-conteudo"
                        );

                    if (
                        !tabelaWrapper ||
                        !barraConteudo
                    ) {
                        return;
                    }

                    barraConteudo.style.width =
                        `${tabelaWrapper.scrollWidth}px`;

                }
            );

        };


    const frame =
        requestAnimationFrame(
            atualizarLargurasBarras
        );


    window.addEventListener(
        "resize",
        atualizarLargurasBarras
    );


    return () => {

        cancelAnimationFrame(
            frame
        );

        window.removeEventListener(
            "resize",
            atualizarLargurasBarras
        );

    };

}, [
    ambientes,
    versaoAtual,
    overFinalAplicado
]);


/*
=====================================================
BARRA SUPERIOR → TABELA
=====================================================
*/

function sincronizarScrollSuperiorOrcamento(
    event
) {

    const barra =
        event.currentTarget;

    const ambiente =
        barra.closest(
            ".orcamento-ambiente"
        );

    if (!ambiente) {
        return;
    }

    const tabela =
        ambiente.querySelector(
            ".orcamento-tabela-wrapper"
        );

    if (!tabela) {
        return;
    }

    tabela.scrollLeft =
        barra.scrollLeft;

}


/*
=====================================================
TABELA → BARRA SUPERIOR
=====================================================
*/

function sincronizarScrollTabelaOrcamento(
    event
) {

    const tabela =
        event.currentTarget;

    const ambiente =
        tabela.closest(
            ".orcamento-ambiente"
        );

    if (!ambiente) {
        return;
    }

    const barra =
        ambiente.querySelector(
            ".orcamento-scroll-superior-barra"
        );

    if (!barra) {
        return;
    }

    barra.scrollLeft =
        tabela.scrollLeft;

}
    /*
    =================================================
    NORMALIZAR STATUS
    =================================================
    */

  


const fasesCompletas = useMemo(() => {
    const base = fasesCustomizadas.length > 0 ? fasesCustomizadas : FASES_PADRAO_INICIAIS;
    const ordenadas = [];
    const restantes = [...base];

    const primeira = restantes.find(f => !f.posicao_apos) || restantes[0];
    if (primeira) {
        ordenadas.push(primeira);
        restantes.splice(restantes.indexOf(primeira), 1);
    }

    let houveAvanco = true;
    while (restantes.length > 0 && houveAvanco) {
        houveAvanco = false;
        for (let i = 0; i < restantes.length; i++) {
            const idxPai = ordenadas.findIndex(o => o.slug === restantes[i].posicao_apos);
            if (idxPai >= 0) {
                ordenadas.splice(idxPai + 1, 0, restantes[i]);
                restantes.splice(i, 1);
                houveAvanco = true;
                break;
            }
        }
    }

    restantes.forEach(item => ordenadas.push(item));

    return ordenadas.map(fc => ({
        status: fc.slug,
        titulo: fc.titulo,
        descricao: fc.descricao || "",
        custom: fc
    }));
}, [fasesCustomizadas]);

const camposPorFaseCompletos = useMemo(() => {
    const mapa = {};
    fasesCompletas.forEach(({ status, custom }) => {
        const camposObj = {};
        (custom?.campos_form || []).forEach(c => {
            if (c.label?.trim()) {
                const label = c.label.trim();
                if (label === "Condições de pagamento") {
                    camposObj[label] = "Transferência/Pix";
                } else if (label === "Decisão da validação") {
                    camposObj[label] = "Validar";
                } else if (label === "Reunião de onboarding deve acontecer?") {
                    camposObj[label] = "Sim";
                } else if (label === "Você aprova a estrutura do orçamento?") {
                    camposObj[label] = "Sim";
                } else if (c.tipo === "sim_nao") {
                    camposObj[label] = "Não";
                } else if (c.tipo === "checkbox") {
                    camposObj[label] = "Nenhum";
                } else {
                    camposObj[label] = "";
                }
            }
        });
        mapa[status] = camposObj;
    });
    return mapa;
}, [fasesCompletas]);

const transicoesCompletas = useMemo(() => {
    const mapa = {};
    fasesCompletas.forEach(({ status, custom }) => {
        const destinosGatilho = (custom?.gatilhos || []).map(g => g.destino).filter(Boolean);
        mapa[status] = Array.from(new Set([...destinosGatilho, "perdidos"]));
    });

    fasesCompletas.forEach(({ status, custom }) => {
        (custom?.fases_origem_permitidas || []).forEach(origem => {
            if (!mapa[origem]) mapa[origem] = ["perdidos"];
            if (!mapa[origem].includes(status)) {
                mapa[origem].push(status);
            }
        });
    });
    return mapa;
}, [fasesCompletas]);


const statusLabel = (value) => {
    const fase = fasesCompletas.find(item => item.status === value);
    return fase?.titulo || "Estruturação da proposta";
};

const statusValue = (value) => {
    const normalizado = normalizeText(value).replace(/ /g, "_");
    const fase = fasesCompletas.find(
        item =>
            item.status === normalizado ||
            normalizeText(item.titulo).replace(/ /g, "_") === normalizado
    );
    return fase?.status || "estruturacao_proposta";
};

const statusAtualNormalizado = statusValue(orcamento.status);

const podeEditarPlanilha =
    !orcamentoId ||
    statusAtualNormalizado === "estruturacao_proposta" ||
    statusAtualNormalizado === "revisao_proposta";

const validarTransicaoStatus = (statusAtual, novoStatus) => {
    const atual = statusValue(statusAtual);
    const novo = statusValue(novoStatus);

    if (atual === novo) return null;

    const permitidas = transicoesCompletas[atual] || [];
    if (!permitidas.includes(novo)) {
        const nomesPermitidos = permitidas.map(st => `"${statusLabel(st)}"`).join(" ou ");
        return `De "${statusLabel(atual)}" só é permitido mover para ${nomesPermitidos || "nenhuma fase"}.`;
    }

    if (novo === "perdidos" || atual === "perdidos") {
        return null;
    }

    // Se a fase de origem não tiver campos no formulário, libera mover direto
    const camposOrigem = camposPorFaseCompletos[atual] || {};
    if (Object.keys(camposOrigem).length === 0) {
        return null;
    }

    return `Para avançar de "${statusLabel(atual)}", responda o formulário na aba "Informações Preenchidas (Fases)" do card.`;
};



    /*
    =================================================
    CARREGAR LISTA DE ORÇAMENTOS
    =================================================
    */

    const carregarListaOrcamentos = async () => {

        try {
            setCarregandoLista(true);
            setErroLista("");

            const { data, error } = await supabase
                .from("vw_orcamentos_resumo_responsaveis")
                .select("*")
                .order("updated_at", { ascending: false });

            if (error) throw error;

            setListaOrcamentos(data || []);

        } catch (error) {

            console.error(error);
            setErroLista(
                error.message ||
                "Não foi possível carregar os orçamentos."
            );

        } finally {
            setCarregandoLista(false);
        }
    };


    /*
    =================================================
    CARREGAR ORÇAMENTO / VERSÃO
    =================================================
    */

    const carregarOrcamento = async (
        quoteId,
        requestedVersionId = ""
    ) => {

        try {
            setErroBase("");

            const { data: quote, error: quoteError } =
                await supabase
                    .from("orcamentos")
                    .select("*")
                    .eq("id", quoteId)
                    .single();

            if (quoteError) throw quoteError;

            const { data: allVersions, error: versionsError } =
                await supabase
                    .from("orcamento_versoes")
                    .select("*")
                    .eq("orcamento_id", quoteId)
                    .order("versao", { ascending: false });

            if (versionsError) throw versionsError;

            setVersoesOrcamento(allVersions || []);

            const version = requestedVersionId
                ? (allVersions || []).find(
                    currentVersion =>
                        currentVersion.id === requestedVersionId
                )
                : (allVersions || [])[0];

            if (!version) {
                throw new Error(
                    "Nenhuma versão encontrada para este orçamento."
                );
            }

            const versionIdToLoad = version.id;

            const [
                ambientesResult,
                itensResult,
                complementosResult
            ] = await Promise.all([
                supabase
                    .from("orcamento_versao_ambientes")
                    .select("*")
                    .eq("versao_id", versionIdToLoad)
                    .order("ordem", { ascending: true }),

                supabase
                    .from("orcamento_itens")
                    .select("*")
                    .eq("versao_id", versionIdToLoad)
                    .order("ordem", { ascending: true }),

                supabase
                    .from("orcamento_item_complementos")
                    .select("*")
                    .order("ordem", { ascending: true })
            ]);

            if (ambientesResult.error) throw ambientesResult.error;
            if (itensResult.error) throw itensResult.error;
            if (complementosResult.error) throw complementosResult.error;

            const complementsByItem = {};

            (complementosResult.data || []).forEach(complemento => {
                if (!complementsByItem[complemento.item_id]) {
                    complementsByItem[complemento.item_id] = [];
                }

                complementsByItem[complemento.item_id].push({
                    id: complemento.id,
                    item_id: complemento.base_item_id || "",
                    item_nome: complemento.item_nome || "",
                    item_descricao: complemento.item_descricao || "",
                    padrao_medicao: complemento.padrao_medicao || "",
                    cor_complexidade_id:
                        complemento.cor_complexidade_id || "",
                    cor_complexidade_cor:
                        complemento.cor_complexidade_cor ?? "",
                    cor_complexidade_nivel:
                        complemento.cor_complexidade_nivel ?? "",
                    valor_m2: complemento.valor_m2 ?? 0
                });
            });

            const itemsByEnvironment = {};

            (itensResult.data || []).forEach(row => {
                if (!itemsByEnvironment[row.ambiente_id]) {
                    itemsByEnvironment[row.ambiente_id] = [];
                }

                itemsByEnvironment[row.ambiente_id].push({
                    id: row.id,
                    original_item_id: row.id,
                    quantidade: row.quantidade ?? 1,
                    nome_item: row.nome_item || "",
                    altura: row.altura_cm != null
                        ? Number(row.altura_cm) / 100
                        : "",
                    largura: row.largura_cm != null
                        ? Number(row.largura_cm) / 100
                        : "",
                    profundidade: row.profundidade_cm != null
                        ? Number(row.profundidade_cm) / 100
                        : "",
                    comprimento: row.comprimento_cm != null
                        ? Number(row.comprimento_cm) / 100
                        : "",
                    diametro: row.diametro_cm != null
                        ? Number(row.diametro_cm) / 100
                        : "",
                    base_item_id: row.base_item_id || "",
                    base_item_nome: row.base_item_nome || "",
                    base_item_descricao: row.base_item_descricao || "",
                    padrao_medicao: row.padrao_medicao || "",
                    mdf_id: row.mdf_id || "",
                    mdf_nome: row.mdf_nome || "",
                    mdf_cor: row.mdf_cor ?? "",
                    cor_complexidade_id:
                        row.cor_complexidade_id || "",
                    cor_complexidade_cor:
                        row.cor_complexidade_cor ?? "",
                    cor_complexidade_nivel:
                        row.cor_complexidade_nivel ?? "",
                    valor_m2: row.valor_m2 ?? 0,
                    m2_total_manual:
                        row.m2_total_manual ?? null,
                    valor_minimo_proposta_manual:
                        row.valor_minimo_proposta_manual ?? null,
                    possui_complementos:
                        Boolean(row.possui_complementos),
                    complementos:
                        complementsByItem[row.id] || [],
                    desconto_adicional:
                        row.desconto_adicional ?? 0,
                    possui_led: Number(row.qtd_led || 0) > 0,
                    quantidade_led: Number(row.qtd_led || 0),
                    possui_metalon:
                        Number(row.qtd_metalon || 0) > 0,
                    quantidade_metalon:
                        Number(row.qtd_metalon || 0),
                    over_analista_percentual:
                        row.over_analista_percentual ?? 0,
                    rt_arquiteto_percentual:
                        row.percentual_rt ?? 0,
                    over_final_novo:
                        Boolean(row.over_final_novo),
                    over_final_percentual_base:
                        row.over_final_percentual_base ?? null,
                     over_final_preco_final_travado:
                        row.over_final_preco_final_travado ?? null,
                    over_final_valor_com_rt_base:
                        row.over_final_preco_final_travado != null
                            ? numberValue(row.valor_mais_rt)
                            : null,
                    over_final_preco_contabilizado:
                        row.over_final_preco_contabilizado ?? 0,
                    over_final_preco_contabilizado:
                        row.over_final_preco_contabilizado ?? 0,
                    
over_final_valor_com_rt_processado:
    row.over_final_valor_com_rt_processado ||
    (
        row.over_final_preco_final_travado != null &&
        row.over_final_percentual_base != null
            ? `${numberValue(row.valor_mais_rt).toFixed(6)}|${numberValue(row.over_final_percentual_base).toFixed(8)}`
            : ""
    )

                });
            });

            setOrcamento({

    nome:
        quote.nome || "",

    cliente:
        quote.cliente || "",



    vendedor_responsavel_id:
        quote.vendedor_responsavel_id || "",

arquiteto_empresa:
    quote.arquiteto_empresa || "",

perfil_cliente:
    quote.perfil_cliente || "",

referencia:
    quote.referencia || "",

caminho_cliente:
    quote.caminho_cliente || "",

temperatura:
    quote.temperatura || "",

    cidade: quote.cidade || "",
bairro: quote.bairro || "",

data_vencimento:
    quote.data_vencimento
        ? String(quote.data_vencimento).slice(0, 10)
        : obterDataVencimentoPadrao(),

    status: statusValue(quote.status || "estruturacao_proposta"),


    observacoes:
        quote.observacoes ||
        OBSERVACOES_PADRAO

});

setStatusSalvo(
    statusValue(quote.status || "rascunho")
);
            setArquitetoManual(
                Boolean(
                    quote.arquiteto_manual
                )
            );

            setAmbientes(
                (ambientesResult.data || []).map(row => ({
                    id: row.id,
                    nome: row.nome || "Ambiente",
                    itens: itemsByEnvironment[row.id] || []
                }))
            );

            if (!ambientesResult.data?.length) {
                setAmbientes([novoAmbiente()]);
            }

           setOrcamentoId(quote.id);
setVersaoId(version.id);
setVersaoAtual(Number(version.versao) || 1);
if (
    Number(version.versao) < 2
) {
    setValorFinalDesejado("");
    setOverFinalAplicado(false);
}

setMultiplicador(
    [1, 1.1, 1.2, 1.3, 1.5].includes(
        Number(version.multiplicador)
    )
        ? Number(version.multiplicador)
        : 1
);

setValorFinalDesejado(
    version.valor_final_desejado_base ??
    version.valor_final_desejado ??
    ""
);

setOverFinalAplicado(
    Boolean(
        version.over_final_aplicado
    )
);

} catch (error) {
            console.error("Erro ao carregar orçamento:", error);
            setErroBase(
                error.message ||
                "Não foi possível carregar o orçamento."
            );
        }
    };


    /*
    =================================================
    LISTA / URL
    =================================================
    */

    useEffect(() => {

        if (!isEditor) {
            carregarListaOrcamentos();
        }

    }, [isEditor]);


    useEffect(() => {

        if (
            !isEditor ||
            !urlOrcamentoId ||
            !rascunhoCarregado ||
            carregandoBase
        ) {
            return;
        }

        let deveCarregarDoBanco = true;

        try {

            /*
            =====================================================
            O ESTADO DA SESSÃO É O PRIMEIRO NÍVEL DO CRM
            =====================================================

            Quando o usuário retorna para a mesma cotação, não
            reconstruímos a tela nem substituímos os dados por uma
            nova leitura do banco. O orçamento já está hidratado
            pela sessão e continua disponível imediatamente.
            =====================================================
            */

            const chaveSessaoExata =
                getSessionStateKey(
                    urlOrcamentoId,
                    urlVersaoId || ""
                );

            let salvo =
                sessionStorage.getItem(
                    chaveSessaoExata
                );

            /*
            Quando a URL ainda não contém a versão, procura também
            o estado "auto" e as chaves de versões salvas do mesmo
            orçamento. Isso evita uma nova carga apenas porque a
            página foi aberta sem ?versao=.
            */
            if (!salvo && !urlVersaoId) {

                const prefixo =
                    `${SESSION_STATE_KEY}:${String(
                        urlOrcamentoId
                    ).trim()}:`;

                const candidatos = [];

                for (
                    let indice = 0;
                    indice < sessionStorage.length;
                    indice += 1
                ) {

                    const chave =
                        sessionStorage.key(indice);

                    if (
                        chave &&
                        chave.startsWith(prefixo)
                    ) {
                        candidatos.push(chave);
                    }

                }

                candidatos.sort();

                for (
                    let indice = candidatos.length - 1;
                    indice >= 0;
                    indice -= 1
                ) {

                    const candidato =
                        sessionStorage.getItem(
                            candidatos[indice]
                        );

                    if (candidato) {
                        salvo = candidato;
                        break;
                    }

                }

            }

            /*
            Compatibilidade com o estado legado global.
            */
            if (!salvo) {
                salvo =
                    sessionStorage.getItem(
                        SESSION_STATE_KEY
                    );
            }

            if (salvo) {

                const dados =
                    JSON.parse(salvo);

                const mesmaCotacao =
                    String(dados.orcamentoId || "") ===
                    String(urlOrcamentoId || "");

                const mesmaVersao =
                    !urlVersaoId ||
                    !dados.versaoId ||
                    String(dados.versaoId || "") ===
                    String(urlVersaoId || "");

                if (
    mesmaCotacao &&
    mesmaVersao &&
    Array.isArray(dados.ambientes)
) {

    // Não interrompe a consulta ao banco.
    // O Supabase precisa atualizar a lista de versões.

    if (
        !urlVersaoId &&
        dados.versaoId
    ) {

        setSearchParams(
            {
                orcamento: urlOrcamentoId,
                versao: dados.versaoId
            },
            { replace: true }
        );

    }
}
            }

        } catch (error) {

            console.error(
                "Erro ao verificar estado da sessão antes do carregamento:",
                error
            );

        }

        if (deveCarregarDoBanco) {

    // Não existe estado local válido.
    // Carrega a versão completa pelo banco.
    carregarOrcamento(
        urlOrcamentoId,
        urlVersaoId || ""
    );

} else {

    // Existe estado local válido.
    // Preserva os ambientes e itens da sessão,
    // mas atualiza a lista de versões pelo Supabase.

    const atualizarVersoes = async () => {

        try {

            const { data, error } = await supabase
                .from("orcamento_versoes")
                .select("*")
                .eq("orcamento_id", urlOrcamentoId)
                .order("versao", { ascending: false });

            if (error) throw error;

            setVersoesOrcamento(data || []);

        } catch (error) {

            console.error(
                "Erro ao atualizar lista de versões:",
                error
            );

        }

    };

    atualizarVersoes();

}

    }, [
        isEditor,
        urlOrcamentoId,
        urlVersaoId,
        rascunhoCarregado,
        carregandoBase
    ]);


   const abrirNovoOrcamento = () => {
    setDadosNovoOrcamento({
        nome: "",
        cliente: "",
        vendedor_responsavel_id: "",
        arquiteto_empresa: "",
        perfil_cliente: "",
        referencia: "",
        caminho_cliente: "",
        cidade: "",
        bairro: "",
        temperatura: "Morna",
        data_vencimento: obterDataVencimentoPadrao()
    });
    setArquitetoManualNovo(false);
    setModalNovoOrcamentoAberto(true);
};

const confirmarCriacaoInicialOrcamento = async (event) => {
    event.preventDefault();

    if (!dadosNovoOrcamento.nome.trim()) {
        mostrarAviso("Informe o nome do orçamento.");
        return;
    }

const { cidade: cidadeLimpa, bairro: bairroLimpo } = await garantirCidadeEBairroNoBanco(
    dadosNovoOrcamento.cidade,
    dadosNovoOrcamento.bairro
);


    sessionStorage.removeItem(getSessionStateKey("", ""));
    sessionStorage.removeItem(getScrollStateKey("", ""));
    sessionStorage.removeItem(SESSION_STATE_KEY);
    sessionStorage.removeItem(SESSION_SCROLL_KEY);

    setOrcamentoId("");
    setVersaoId("");
    setVersaoAtual(0);
    setVersoesOrcamento([]);
    setMultiplicador(1);
    setValorFinalDesejado("");
    setOverFinalAplicado(false);
    setArquitetoManual(arquitetoManualNovo);

    setOrcamento({
        nome: dadosNovoOrcamento.nome.trim(),
        cliente: dadosNovoOrcamento.cliente.trim(),
        vendedor_responsavel_id: dadosNovoOrcamento.vendedor_responsavel_id,
        arquiteto_empresa: dadosNovoOrcamento.arquiteto_empresa.trim(),
        perfil_cliente: dadosNovoOrcamento.perfil_cliente,
        referencia: dadosNovoOrcamento.referencia,
        caminho_cliente: dadosNovoOrcamento.caminho_cliente,
        cidade: cidadeLimpa,
        bairro: bairroLimpo,
        temperatura: dadosNovoOrcamento.temperatura || "Morna",
        data_vencimento: dadosNovoOrcamento.data_vencimento || obterDataVencimentoPadrao(),
        status: "estruturacao_proposta",
        observacoes: gerarObservacoesPadrao(0)
    });

        setAmbientes([novoAmbiente()]);
    setModalNovoOrcamentoAberto(false);
    setSearchParams({ novo: "1" });
};

// 👇 ADICIONE ESTA FUNÇÃO LOGO ABAIXO:
const editarOrcamento = row => {
    setSearchParams({
        orcamento: row.id,
        versao: row.versao_id || ""
    });
};


    // =====================================================
// MOVER ORÇAMENTO ENTRE AS FASES DO KANBAN
// =====================================================


const moverOrcamentoKanban = async (idCard, novoStatus) => {
    if (!idCard || !novoStatus || orcamentoMovendoId) return;

    const cardAtual = listaOrcamentos.find(item => String(item.id) === String(idCard));
    if (!cardAtual) return;

    const statusOrigem = statusValue(cardAtual.status);
    const statusDestino = statusValue(novoStatus);

    if (statusOrigem === statusDestino) return;

    const erroRegra = validarTransicaoStatus(statusOrigem, statusDestino);
    if (erroRegra) {
        mostrarAviso(erroRegra);
        setOrcamentoArrastadoId(null);
        setColunaEmDestaque(null);

        // Se o bloqueio for por falta de formulário da fase atual, já abre o card direto na aba e no formulário certo
                if (
            statusDestino !== "perdidos" &&
            Object.keys(camposPorFaseCompletos).includes(statusOrigem)
        ) {

            setCardDetalhes({
                ...cardAtual,
                data_vencimento: cardAtual.data_vencimento
                    ? String(cardAtual.data_vencimento).slice(0, 10)
                    : ""
            });
            setAbaCardDetalhes("historico");
            setCarregandoHistorico(true);

            const { data } = await supabase
                .from("orcamento_historico_fases")
                .select("*")
                .eq("orcamento_id", cardAtual.id)
                .order("created_at", { ascending: false });

            const listaHist = data || [];
            setHistoricoCard(listaHist);
            setCarregandoHistorico(false);

            const faseTitulo = statusLabel(statusOrigem);
            const registroSalvo = listaHist.find(
                reg =>
                    reg.fase_destino === faseTitulo &&
                    reg.dados_preenchidos &&
                    Object.keys(reg.dados_preenchidos).length > 0
            );

            setEditandoHistoricoId(statusOrigem);
            setDadosEdicaoHistorico({
                ...(camposPorFaseCompletos[statusOrigem] || {}),
                ...(registroSalvo?.dados_preenchidos || {})
            });
        }
        return;
    }

        await efetivarTransicaoFase({
        orcamento: cardAtual,
        faseOrigem: statusOrigem,
        faseDestino: statusDestino,
        dadosPreenchidos: {}
    });

    if (statusDestino === "perdidos") {
        setCardDetalhes({
            ...cardAtual,
            status: "perdidos",
            data_vencimento: obterDataVencimentoPadrao()
        });
        setAbaCardDetalhes("historico");
        setCarregandoHistorico(true);

        const { data } = await supabase
            .from("orcamento_historico_fases")
            .select("*")
            .eq("orcamento_id", cardAtual.id)
            .order("created_at", { ascending: false });

        setHistoricoCard(data || []);
        setCarregandoHistorico(false);
        setEditandoHistoricoId("perdidos");
        setDadosEdicaoHistorico({ ...camposPorFaseCompletos.perdidos });
    }
};



const efetivarTransicaoFase = async ({
    orcamento: card,
    faseOrigem,
    faseDestino,
    dadosPreenchidos = {},
    comentario = "",
    tipo = "transicao",
    destaqueVermelho = false
}) => {
    try {
        setOrcamentoMovendoId(card.id);
        const novaDataVencimento = obterDataVencimentoPadrao();

        const { error: updateError } = await supabase
            .from("orcamentos")
            .update({
                status: faseDestino,
                data_vencimento: `${novaDataVencimento}T23:59:59`
            })
            .eq("id", card.id);

        if (updateError) throw updateError;

        const autor = await obterUsuarioLogadoInfo();

        const { error: histError } = await supabase
            .from("orcamento_historico_fases")
            .insert({
                orcamento_id: card.id,
                fase_origem: statusLabel(faseOrigem),
                fase_destino: statusLabel(faseDestino),
                tipo,
                destaque_vermelho: destaqueVermelho,
                comentario: comentario || null,
                dados_preenchidos: dadosPreenchidos,
                created_by: autor.id,
                autor_nome: autor.nome
            });

        if (histError) throw histError;

                setModalFase(null);

        if (isEditor && String(orcamentoAtualId) === String(card.id)) {
            setOrcamento(atual => ({
                ...atual,
                status: faseDestino,
                data_vencimento: novaDataVencimento
            }));
            setStatusSalvo(faseDestino);
        }

        await carregarListaOrcamentos();
        mostrarAviso(`Fase atualizada para "${statusLabel(faseDestino)}".`, "sucesso");

    } catch (error) {
        console.error(error);
        mostrarAviso(error.message || "Erro ao mover o card.");
    } finally {
        setOrcamentoMovendoId(null);
        setOrcamentoArrastadoId(null);
        setColunaEmDestaque(null);
    }
};
const confirmarFormularioFase = async (event, acaoValidacao = "confirmar") => {
    event.preventDefault();
    if (!modalFase) return;

    const { orcamento: card, faseOrigem, faseDestino } = modalFase;

    // 1. EM ANÁLISE
    if (faseDestino === "em_analise") {
        if (formFase.aprova_estrutura === "Sim") {
            await efetivarTransicaoFase({
                orcamento: card,
                faseOrigem,
                faseDestino: "envio_proposta",
                dadosPreenchidos: {
                    "Você aprova a estrutura do orçamento?": "Sim"
                }
            });
        } else {
            if (!String(formFase.motivo_revisao || "").trim()) {
                mostrarAviso("Descreva o que precisa ser revisado.");
                return;
            }
            await efetivarTransicaoFase({
                orcamento: card,
                faseOrigem,
                faseDestino: "revisao_proposta",
                tipo: "revisao",
                destaqueVermelho: true,
                comentario: formFase.motivo_revisao.trim(),
                dadosPreenchidos: {
                    "Você aprova a estrutura do orçamento?": "Não",
                    "O que precisa ser revisado": formFase.motivo_revisao.trim()
                }
            });
        }
        return;
    }

    // 2. ENVIO DA PROPOSTA
    if (faseDestino === "envio_proposta") {
        if (!formFase.canal_envio.trim() || !formFase.destinatario_envio.trim()) {
            mostrarAviso("Preencha o canal e o destinatário do envio.");
            return;
        }
        await efetivarTransicaoFase({
            orcamento: card,
            faseOrigem,
            faseDestino: "envio_proposta",
            dadosPreenchidos: {
                "Canal de envio": formFase.canal_envio.trim(),
                "Enviado para": formFase.destinatario_envio.trim()
            }
        });
        return;
    }

    // 3. ALINHAMENTO
    if (faseDestino === "alinhamento") {
        await efetivarTransicaoFase({
            orcamento: card,
            faseOrigem,
            faseDestino: "alinhamento",
            comentario: formFase.detalhes_alinhamento || "",
            dadosPreenchidos: {
                "Condições de pagamento": formFase.condicao_pagamento,
                "Parcelamento": formFase.parcelamento === "Sim" ? `Sim (${formFase.parcelas})` : "Não",
                "Detalhes": formFase.detalhes_alinhamento || "—"
            }
        });
        return;
    }

    // 4. FECHAMENTO
        // FECHAMENTO (agora inclui os campos de pagamento e detalhes)
    if (faseDestino === "fechamento") {
        if (!String(formFase.motivo_onboarding || "").trim()) {
            mostrarAviso("Informe o motivo sobre a reunião de onboarding.");
            return;
        }
        const resumoDetalhes = [
            formFase.detalhes_alinhamento?.trim(),
            formFase.observacao_producao?.trim()
        ].filter(Boolean).join(" | ");

        await efetivarTransicaoFase({
            orcamento: card,
            faseOrigem,
            faseDestino: "fechamento",
            comentario: resumoDetalhes,
            dadosPreenchidos: {
                "Condições de pagamento": formFase.condicao_pagamento,
                "Parcelamento": formFase.parcelamento === "Sim" ? `Sim (${formFase.parcelas})` : "Não",
                "Detalhes": formFase.detalhes_alinhamento || "—",
                "Data prevista para entrega do projeto": formFase.data_entrega_projeto || "—",
                "Previsão de medição - Piso/Forro": formFase.previsao_medicao_piso_forro || "—",
                "Previsão de medição - Bancadas": formFase.previsao_medicao_bancadas || "—",
                "Reunião de onboarding deve acontecer?": formFase.reuniao_onboarding,
                "Motivo Onboarding": formFase.motivo_onboarding.trim(),
                "Receberá cronograma e relatórios": formFase.destinatario_cronograma || "—",
                "Observação para produção": formFase.observacao_producao || "—"
            }
        });
        return;
    }


    // 5. VALIDAÇÃO DA VENDA
    if (faseDestino === "validacao_venda") {
        const marcados = Object.entries(formFase.checklist || {})
            .filter(([, ok]) => ok)
            .map(([nome]) => nome);

        if (acaoValidacao === "revisar") {
            await efetivarTransicaoFase({
                orcamento: card,
                faseOrigem,
                faseDestino: "revisao_proposta",
                tipo: "revisao",
                destaqueVermelho: true,
                comentario: "Retornado da Validação da venda para revisão do orçamento.",
                dadosPreenchidos: {
                    "Ação na Validação": "Revisar orçamento",
                    "Itens conferidos": marcados.join(", ") || "Nenhum"
                }
            });
        } else {
            await efetivarTransicaoFase({
                orcamento: card,
                faseOrigem,
                faseDestino: "ganhos",
                dadosPreenchidos: {
                    "Ação na Validação": "Confirmado (Venda Ganha)",
                    "Checklist validado": marcados.join(", ") || "Nenhum"
                }
            });
        }
    }
};

// =====================================================
// INICIAR ARRASTE
// =====================================================

const iniciarArrasteOrcamento = (event, row) => {

    if (orcamentoMovendoId) {
        event.preventDefault();
        return;
    }

    setOrcamentoArrastadoId(row.id);

    event.dataTransfer.effectAllowed = "move";

    event.dataTransfer.setData(
        "text/plain",
        String(row.id)
    );

};


// =====================================================
// ARRASTE SOBRE UMA COLUNA
// =====================================================

const arrastarSobreColuna = (event, status) => {

    event.preventDefault();

    event.dataTransfer.dropEffect = "move";

    setColunaEmDestaque(status);

};


// =====================================================
// SAIR DE UMA COLUNA
// =====================================================

const sairDaColuna = event => {

    if (
        event.currentTarget.contains(event.relatedTarget)
    ) {
        return;
    }

    setColunaEmDestaque(null);

};


// =====================================================
// SOLTAR ORÇAMENTO NA COLUNA
// =====================================================

const soltarOrcamentoNaColuna = async (event, statusDestino) => {

    event.preventDefault();

    const idArrastado =
        event.dataTransfer.getData("text/plain") ||
        orcamentoArrastadoId;

    setColunaEmDestaque(null);

    if (!idArrastado) return;

    await moverOrcamentoKanban(
        idArrastado,
        statusDestino
    );

};
// =====================================================
// LIBERAR ALTERAÇÃO DO VALOR FINAL DESEJADO — V2
// =====================================================

const liberarAlteracaoValorFinal = () => {

    if (Number(versaoAtual) < 2) {
        return;
    }

    // Limpa o controle de processamento dos novos itens.
    precosProcessadosNovosItensRef.current.clear();

    // Remove o congelamento dos preços de todos os itens.
    setAmbientes(atual =>
        atual.map(ambiente => ({
            ...ambiente,

            itens: ambiente.itens.map(item => ({
                ...item,

                                over_final_novo: false,
                over_final_percentual_base: null,
                over_final_preco_final_travado: null,
                over_final_valor_com_rt_base: null,
                over_final_preco_contabilizado: 0,
                over_final_valor_com_rt_processado: "",

            })),
        }))
    );

    // Libera novamente o campo e o botão OK.
    setOverFinalAplicado(false);

    mostrarAviso(
        "Valor liberado para alteração. Informe o novo valor e clique em OK.",
        "sucesso"
    );
};
    const trocarVersao = event => {

        const selectedVersionId = event.target.value;

        if (!selectedVersionId || !urlOrcamentoId) return;

        setRascunhoCarregado(false);
        estadoHidratadoRef.current = false;

        setSearchParams({
            orcamento: urlOrcamentoId,
            versao: selectedVersionId
        });
    };

const executarExclusaoOrcamentoDefinitiva = async row => {
    try {
        setCarregandoLista(true);
        setErroLista("");

        const { error } = await supabase
            .from("orcamentos")
            .delete()
            .eq("id", row.id);

        if (error) throw error;

        await carregarListaOrcamentos();

        mostrarAviso(
            "Orçamento excluído com sucesso.",
            "sucesso"
        );
    } catch (error) {
        console.error(error);

        setErroLista(
            error.message ||
            "Não foi possível excluir o orçamento."
        );

        mostrarAviso(
            error.message ||
            "Não foi possível excluir o orçamento."
        );
    } finally {
        setCarregandoLista(false);
    }
};

const excluirOrcamento = row => {
    pedirConfirmacao({
        mensagem:
            `1ª Confirmação: Deseja realmente excluir o orçamento "${row.nome}"?\n\n` +
            "Todas as versões, ambientes, itens e complementos vinculados a este orçamento serão removidos.",

        onConfirmar: () => {
            setTextoConfirmacaoExclusao("");
            setConfirmacaoExcluirOrcamento(row);
        }
    });
};


    /*
    =================================================
    ATUALIZAR DADOS DO ORÇAMENTO
    =================================================
    */

    const atualizarCampo = async (campo, valor) => {

        


    if (campo === "status") {
        const novoStatus = statusValue(valor);
        const statusOrigem = statusValue(orcamento.status);

        if (statusOrigem === novoStatus) return;

        const erroRegra = validarTransicaoStatus(statusOrigem, novoStatus);
        if (erroRegra) {
            mostrarAviso(erroRegra);
            return;
        }

        let idAtual = String(orcamentoId || urlOrcamentoId || "").trim();

        if (podeEditarPlanilha) {
            const idSalvo = await salvarOrcamento({ silencioso: true });
            if (!idSalvo) {
                return;
            }
            idAtual = String(idSalvo).trim();
        }

        if (!idAtual) return;

        await efetivarTransicaoFase({
            orcamento: {
                id: idAtual,
                nome: orcamento.nome,
                status: statusOrigem
            },
            faseOrigem: statusOrigem,
            faseDestino: novoStatus,
            dadosPreenchidos: {}
        });
        return;
    }



    // Os demais campos continuam funcionando como antes.
   
setOrcamento(atual => {

    const novoOrcamento = {
        ...atual,
        [campo]: valor
    };

    // Alterar manualmente o vencimento
    // não renova o prazo automaticamente.
    if (campo === "data_vencimento") {
        return novoOrcamento;
    }

    // Qualquer outro campo renova o prazo
    // para mais sete dias.
    return {
        ...novoOrcamento,
        data_vencimento: obterDataVencimentoPadrao()
    };

});}

const renovarDataVencimento = () => {

    setOrcamento(atual => ({
        ...atual,
        data_vencimento: obterDataVencimentoPadrao()
    }));

};
    /*
    =================================================
    ADICIONAR AMBIENTE
    =================================================
    */

const adicionarAmbiente =
    () => {

        setAmbientes(
            atual => [

                ...atual,

                novoAmbiente(
                    `Ambiente ${atual.length + 1}`
                )

            ]
        );

        // Renova o vencimento da proposta
        // para sete dias à frente.
        renovarDataVencimento();

    };

    /*
    =================================================
    REMOVER AMBIENTE
    =================================================
    */

const removerAmbiente =
    (
        ambienteId
    ) => {

        // Não permite remover o último ambiente.
        if (ambientes.length <= 1) {
            return;
        }

        setAmbientes(
            atual =>
                atual.filter(
                    ambiente =>
                        ambiente.id !== ambienteId
                )
        );

        // Renova o vencimento da proposta
        // para sete dias à frente.
        renovarDataVencimento();

    };

    /*
    =================================================
    RENOMEAR AMBIENTE
    =================================================
    */

const atualizarAmbiente =
    (
        ambienteId,
        valor
    ) => {

        setAmbientes(
            atual =>
                atual.map(
                    ambiente =>
                        ambiente.id ===
                        ambienteId

                            ? {

                                ...ambiente,

                                nome:
                                    valor

                            }

                            : ambiente
                )
        );

        // Renova o vencimento da proposta
        // ao alterar o nome do ambiente.
        renovarDataVencimento();

    };

    /*
    =================================================
    ADICIONAR ITEM
    =================================================
    */

    const adicionarItem =
        (
            ambienteId
        ) => {

            const itemNovo = novoItem();

            /*
            Se o Over Final já estiver aplicado, marca o item como novo.
            Depois que ele receber os dados e tiver um Preço Final de
            Todos calculado, esse valor será somado ao Valor Final Desejado.

            O controle fica no rascunho da sessão. O banco não precisa
            de novas colunas.
            */
            if (
                Number(versaoAtual) >= 2 &&
                overFinalAplicado
            ) {
                itemNovo.over_final_novo = true;
                itemNovo.over_final_preco_contabilizado = 0;
                itemNovo.over_final_valor_com_rt_processado = "";

                // Congela o percentual que já estava aplicado antes da inclusão.
                // O preço do novo item será calculado por essa referência,
                // sem usar o percentual temporariamente reduzido pelo próprio item.
                itemNovo.over_final_percentual_base = Math.max(
                    0,
                    numberValue(percentualOverFinal)
                );
            }

                       setAmbientes(
                atual =>
                    atual.map(
                        ambiente =>
                            ambiente.id ===
                            ambienteId

                                ? {

                                    ...ambiente,

                                    itens: [

                                        ...ambiente.itens,

                                        itemNovo

                                    ]

                                }

                                : ambiente
                    )
            );

            // Renova o vencimento da proposta
            // ao adicionar um novo item.
            renovarDataVencimento();

        };


    /*
    =================================================
    REMOVER ITEM
    =================================================
    */

const removerItem =
    (
        ambienteId,
        itemId
    ) => {

        setAmbientes(
            atual =>
                atual.map(
                    ambiente =>
                        ambiente.id ===
                        ambienteId

                            ? {

                                ...ambiente,

                                itens:
                                    ambiente.itens.filter(
                                        item =>
                                            item.id !==
                                            itemId
                                    )

                            }

                            : ambiente
                )
        );

        // Renova o vencimento da proposta
        // ao remover um item.
        renovarDataVencimento();

    };
    
   
/*
=================================================
ATUALIZAR ITEM
=================================================
*/

const atualizarItem = (
    ambienteId,
    itemId,
    campo,
    valor
) => {

    setAmbientes(atual => {

        /*
        =================================================
        REPLICAÇÃO INICIAL DO PERCENTUAL DE RT
        =================================================

        Quando o usuário altera o RT do primeiro item
        do orçamento, replica o percentual para todos
        os demais itens, inclusive de outros ambientes.

        Depois, os itens podem ser editados individualmente.
        =================================================
        */

        const primeiroAmbiente = atual.find(
            ambiente =>
                Array.isArray(ambiente.itens) &&
                ambiente.itens.length > 0
        );

        const primeiroItem =
            primeiroAmbiente?.itens?.[0];

        const alterandoRtDoPrimeiroItem =
            campo === "rt_arquiteto_percentual" &&
            primeiroAmbiente?.id === ambienteId &&
            primeiroItem?.id === itemId;

        /*
        =================================================
        SE FOR O PRIMEIRO ITEM: ATUALIZA TODOS OS RTS
        =================================================
        */

        if (alterandoRtDoPrimeiroItem) {

            return atual.map(ambiente => ({
                ...ambiente,

                itens: ambiente.itens.map(item => ({
                    ...item,

                    rt_arquiteto_percentual: valor
                }))
            }));

            

        }

        /*
        =================================================
        DEMAIS ITENS: ATUALIZA SOMENTE O ITEM SELECIONADO
        =================================================
        */

        return atual.map(ambiente => {

            if (ambiente.id !== ambienteId) {
                return ambiente;
            }

            return {
                ...ambiente,

                itens: ambiente.itens.map(item => {

                    if (item.id !== itemId) {
                        return item;
                    }

                    return {
                        ...item,

                        [campo]: valor
                    };

                }) 
            };

               });

    });

    // Renova o vencimento da proposta
    // para sete dias à frente.
    renovarDataVencimento();

};


/*
=================================================
ATUALIZAR QUANTIDADE DE LED / METALON
=================================================
*/

const atualizarQuantidadeExtra =
    (
        ambienteId,
        itemId,
        campo,
        valor,
        maximo
    ) => {

    const quantidade =
        Math.min(
            maximo,
            Math.max(
                0,
                Number(
                    valor
                ) || 0
            )
        );

    setAmbientes(
        atual =>
            atual.map(
                ambiente => {

                    if (
                        ambiente.id !==
                        ambienteId
                    ) {

                        return ambiente;

                    }

                    return {

                        ...ambiente,

                        itens:
                            ambiente.itens.map(
                                item =>

                                    item.id ===
                                    itemId

                                        ? {

                                            ...item,

                                            [campo]:
                                                quantidade

                                        }

                                        : item
                            )

                    };

                }
            )
     );

    // Renova o vencimento da proposta
    // para sete dias à frente.
    renovarDataVencimento();

};

/*
=================================================
ATIVAR / DESATIVAR LED / METALON
=================================================
*/

const alternarExtra =
    (
        ambienteId,
        itemId,
        campoPossui,
        campoQuantidade,
        ativo
    ) => {

    setAmbientes(
        atual =>
            atual.map(
                ambiente => {

                    if (
                        ambiente.id !==
                        ambienteId
                    ) {

                        return ambiente;

                    }

                    return {

                        ...ambiente,

                        itens:
                            ambiente.itens.map(
                                item => {

                                    if (
                                        item.id !==
                                        itemId
                                    ) {

                                        return item;

                                    }

                                    return {

                                        ...item,

                                        [campoPossui]:
                                            ativo,

                                        [campoQuantidade]:
                                            ativo
                                                ? Math.max(
                                                    1,
                                                    Number(
                                                        item[
                                                            campoQuantidade
                                                        ]
                                                    ) || 1
                                                )
                                                : 0

                                    };

                                }
                            )

                    };

                }
            )
    );

    // Renova o vencimento da proposta
    // para sete dias à frente.
    renovarDataVencimento();

};
    /*
    =================================================
    ADICIONAR COMPLEMENTO
    =================================================
    */

    const adicionarComplemento =
        (
            ambienteId,
            itemId
        ) => {

            setAmbientes(
                atual =>
                    atual.map(
                        ambiente => {

                            if (
                                ambiente.id !==
                                ambienteId
                            ) {

                                return ambiente;

                            }


                            return {

                                ...ambiente,

                                itens:
                                    ambiente.itens.map(
                                        item => {

                                            if (
                                                item.id !==
                                                itemId
                                            ) {

                                                return item;

                                            }


                                            const complementos =
                                                Array.isArray(
                                                    item.complementos
                                                )
                                                    ? item.complementos
                                                    : [];


                                            if (
                                                complementos.length >=
                                                MAX_COMPLEMENTOS
                                            ) {

                                                return item;

                                            }


                                            return {

                                                ...item,

                                                possui_complementos:
                                                    true,

                                                complementos: [

                                                    ...complementos,

                                                    novoComplemento()

                                                ]

                                            };

                                        }
                                    )

                            };

                        }
                    )
            );

            // Renova o vencimento da proposta
            // para sete dias à frente.
            renovarDataVencimento();

        };


    /*
    =================================================
    REMOVER COMPLEMENTO
    =================================================
    */

    const removerComplemento =
        (
            ambienteId,
            itemId,
            complementoId
        ) => {

            setAmbientes(
                atual =>
                    atual.map(
                        ambiente => {

                            if (
                                ambiente.id !==
                                ambienteId
                            ) {

                                return ambiente;

                            }


                            return {

                                ...ambiente,

                                itens:
                                    ambiente.itens.map(
                                        item => {

                                            if (
                                                item.id !==
                                                itemId
                                            ) {

                                                return item;

                                            }


                                            const complementos =
                                                (
                                                    item.complementos ||
                                                    []
                                                ).filter(
                                                    complemento =>
                                                        complemento.id !==
                                                        complementoId
                                                );


                                            return {

                                                ...item,

                                                complementos

                                            };

                                        }
                                    )

                            };

                        }
                    )
               );

            // Renova o vencimento da proposta
            // para sete dias à frente.
            renovarDataVencimento();

        };


    /*
    =================================================
    ATUALIZAR COMPLEMENTO
    =================================================
    */

    const atualizarComplemento =
        (
            ambienteId,
            itemId,
            complementoId,
            campo,
            valor
        ) => {

            setAmbientes(
                atual =>
                    atual.map(
                        ambiente => {

                            if (
                                ambiente.id !==
                                ambienteId
                            ) {

                                return ambiente;

                            }


                            return {

                                ...ambiente,

                                itens:
                                    ambiente.itens.map(
                                        item => {

                                            if (
                                                item.id !==
                                                itemId
                                            ) {

                                                return item;

                                            }


                                            return {

                                                ...item,

                                                complementos:
                                                    (
                                                        item.complementos ||
                                                        []
                                                    ).map(
                                                        complemento =>

                                                            complemento.id ===
                                                            complementoId

                                                                ? {

                                                                    ...complemento,

                                                                    [campo]:
                                                                        valor

                                                                }

                                                                : complemento

                                                    )

                                            };

                                        }
                                    )

                            };

                        }
                    )
            );

            // Renova o vencimento da proposta
            // para sete dias à frente.
            renovarDataVencimento();

        };


    /*
    =================================================
    SELECIONAR ITEM BASE
    =================================================
    */

const selecionarItemBase =
    async (
        ambienteId,
        itemId,
        baseId
    ) => {

            const base =
                itensBase.find(
                    item =>
                        item.id ===
                        baseId
                );

let valoresDoItem = [];

try {

    if (baseId) {

        const {
            data,
            error
        } = await supabase
            .from(
                "tabela_preco_valores"
            )
            .select(
                [
                    "id",
                    "item_id",
                    "cor",
                    "complexidade",
                    "formula",
                    "valor_calculado",
                    "valor_manual",
                    "usar_valor_manual",
                    "ativo"
                ].join(",")
            )
            .eq(
                "item_id",
                baseId
            )
            .eq(
                "ativo",
                true
            )
            .order(
                "cor",
                {
                    ascending: true
                }
            )
            .order(
                "complexidade",
                {
                    ascending: true
                }
            );

        if (error) {
            throw error;
        }

        valoresDoItem =
            data || [];

    }

} catch (error) {

    console.error(
        "Erro ao carregar variações do item:",
        error
    );

}
if (
    valoresDoItem.length > 0
) {

    setValoresBase(
        atual => {

            const chave =
                String(
                    baseId ?? ""
                ).trim();

            const semValoresDoItem =
                (atual || []).filter(
                    valor =>
                        String(
                            valor?.item_id ?? ""
                        ).trim() !== chave
                );

            return [
                ...semValoresDoItem,
                ...valoresDoItem
            ];

        }
    );

}
            setAmbientes(
                atual =>
                    atual.map(
                        ambiente => {

                            if (
                                ambiente.id !==
                                ambienteId
                            ) {

                                return ambiente;

                            }


                            return {

                                ...ambiente,

                                itens:
                                    ambiente.itens.map(
                                        item => {

                                            if (
                                                item.id !==
                                                itemId
                                            ) {

                                                return item;

                                            }


                                            return {

                                                ...item,

                                                base_item_id:
                                                    base?.id ||
                                                    "",

                                                base_item_nome:
                                                    base?.nome ||
                                                    "",

                                                base_item_descricao:
                                                    base?.descricao ||
                                                    "",

                                                padrao_medicao:
                                                    base?.padrao_medicao ||
                                                    "",

                                                cor_complexidade_id:
                                                    "",

                                                cor_complexidade_cor:
                                                    "",

                                                cor_complexidade_nivel:
                                                    "",

                                                valor_m2:
                                                    0

                                            };

                                        }
                                    )

                            };

                        }
                    )
            );

            // Renova o vencimento da proposta
            // para sete dias à frente.
            renovarDataVencimento();

        };

    /*
    =================================================
    SELECIONAR MDF
    =================================================
    */

    const selecionarMdf =
        (
            ambienteId,
            itemId,
            mdfId
        ) => {

            const mdf =
                mdfs.find(
                    item =>
                        item.id ===
                        mdfId
                );


            setAmbientes(
                atual =>
                    atual.map(
                        ambiente => {

                            if (
                                ambiente.id !==
                                ambienteId
                            ) {

                                return ambiente;

                            }


                            return {

                                ...ambiente,

                                itens:
                                    ambiente.itens.map(
                                        item => {

                                            if (
                                                item.id !==
                                                itemId
                                            ) {

                                                return item;

                                            }


                                           


                                            return {

                                                ...item,

                                                mdf_id:
                                                    mdf?.id ||
                                                    "",

                                                mdf_nome:
                                                    mdf?.nome ||
                                                    "",

                                                mdf_cor:
                                                    mdf
                                                        ? getColorNumber(
                                                            mdf.cor
                                                        )
                                                        : "",

                                                cor_complexidade_id:
                                                    "",

                                                cor_complexidade_cor:
                                                    "",

                                                cor_complexidade_nivel:
                                                    "",

                                                valor_m2:
                                                    0

                                             

                                            };

                                        }
                                    )

                            };

                        }
                    )
            );

            // Renova o vencimento da proposta
            // para sete dias à frente.
            renovarDataVencimento();

        };


    const garantirValoresItemBase =
    async (
        baseId
    ) => {

        const chave =
            String(
                baseId || ""
            ).trim();

        if (!chave) {
            return [];
        }

        const existentes =
            (valoresBase || []).filter(
                valor =>
                    String(
                        valor?.item_id ?? ""
                    ).trim() === chave
            );

        if (existentes.length > 0) {
            return existentes;
        }

        try {

            const {
                data,
                error
            } = await supabase
                .from("tabela_preco_valores")
                .select(
                    [
                        "id",
                        "item_id",
                        "cor",
                        "complexidade",
                        "formula",
                        "valor_calculado",
                        "valor_manual",
                        "usar_valor_manual",
                        "ativo"
                    ].join(",")
                )
                .eq("item_id", baseId)
                .eq("ativo", true)
                .order("cor", { ascending: true })
                .order("complexidade", { ascending: true });

            if (error) {
                throw error;
            }

            const valores =
                data || [];

            if (valores.length > 0) {

                setValoresBase(
                    atual => {

                        const semMesmoItem =
                            (atual || []).filter(
                                valor =>
                                    String(
                                        valor?.item_id ?? ""
                                    ).trim() !== chave
                            );

                        return [
                            ...semMesmoItem,
                            ...valores
                        ];

                    }
                );

            }

            return valores;

        } catch (error) {

            console.error(
                "Erro ao garantir valores do item da base:",
                error
            );

            return [];

        }

    };


    const obterValoresDisponiveis =
    (
        item
    ) => {

        if (
            !item?.base_item_id ||
            item?.mdf_cor === "" ||
            item?.mdf_cor === null ||
            item?.mdf_cor === undefined
        ) {

            return [];

        }


        const itemBaseId =
            String(
                item.base_item_id
            ).trim();


        const tipoCorMdf =
            getColorNumber(
                item.mdf_cor
            );


        if (
            !itemBaseId ||
            tipoCorMdf === null
        ) {

            return [];

        }


        return (
            valoresBase || []
        )
            .filter(
                valor => {

                    const valorItemId =
                        String(
                            valor?.item_id ?? ""
                        ).trim();


                    const valorCor =
                        getColorNumber(
                            valor?.cor
                        );


                    return (

                        valorItemId ===
                            itemBaseId &&

                        valorCor ===
                            tipoCorMdf &&

                        Boolean(
                            valor?.ativo
                        )

                    );

                }
            )
            .sort(
                (
                    a,
                    b
                ) =>
                    Number(
                        a.complexidade
                    ) -
                    Number(
                        b.complexidade
                    )
            );

    };
/*
=================================================
CARREGAR VALORES DO COMPLEMENTO
=================================================

Busca diretamente na tabela de preços todas
as combinações de cor + complexidade do item
selecionado como complemento.

IMPORTANTE:

O complemento NÃO depende do MDF do item
principal.
=================================================
*/

const carregarValoresComplemento =
    async (
        complementoItemId
    ) => {

        if (
            !complementoItemId
        ) {

            return [];

        }


        const chave =
            String(
                complementoItemId
            ).trim();


        /*
        =========================================
        SE JÁ FOI CARREGADO, USA O CACHE
        =========================================
        */

        if (
            Object.prototype.hasOwnProperty.call(
                valoresComplementos,
                chave
            )
        ) {

            return (
                valoresComplementos[
                    chave
                ] || []
            );

        }


        try {

            const {
                data,
                error
            } = await supabase

                .from(
                    "tabela_preco_valores"
                )

                .select(
                    [
                        "id",
                        "item_id",
                        "cor",
                        "complexidade",
                        "formula",
                        "valor_calculado",
                        "valor_manual",
                        "usar_valor_manual",
                        "ativo"
                    ].join(",")
                )

                .eq(
                    "item_id",
                    complementoItemId
                )

                .eq(
                    "ativo",
                    true
                )

                .order(
                    "cor",
                    {
                        ascending:
                            true
                    }
                )

                .order(
                    "complexidade",
                    {
                        ascending:
                            true
                    }
                );


            if (
                error
            ) {

                throw error;

            }


            /*
            =========================================
            SOMENTE COMBINAÇÕES PREENCHIDAS
            =========================================

            Uma combinação será exibida se tiver:

            - fórmula
            OU
            - valor manual ativado
            =========================================
            */

            const valores =
                (
                    data || []
                )
                    .filter(
                        valor => {

                            const possuiFormula =
                                String(
                                    valor?.formula ??
                                    ""
                                ).trim()
                                !==
                                "";


                            const possuiValorManual =
                                Boolean(
                                    valor?.usar_valor_manual
                                ) &&
                                valor?.valor_manual !==
                                    null &&
                                valor?.valor_manual !==
                                    "";


                            return (
                                possuiFormula ||
                                possuiValorManual
                            );

                        }
                    )
                    .sort(
                        (
                            a,
                            b
                        ) => {

                            const corA =
                                Number(
                                    a?.cor
                                ) || 0;

                            const corB =
                                Number(
                                    b?.cor
                                ) || 0;


                            if (
                                corA !==
                                corB
                            ) {

                                return (
                                    corA -
                                    corB
                                );

                            }


                            return (
                                (
                                    Number(
                                        a?.complexidade
                                    ) || 0
                                ) -
                                (
                                    Number(
                                        b?.complexidade
                                    ) || 0
                                )
                            );

                        }
                    );


            /*
            =========================================
            SALVA NO CACHE
            =========================================
            */

            setValoresComplementos(
                atual => ({
                    ...atual,

                    [chave]:
                        valores

                })
            );


            return valores;

        } catch (
            error
        ) {

            console.error(
                "Erro ao carregar valores do complemento:",
                error
            );


            setValoresComplementos(
                atual => ({
                    ...atual,

                    [chave]:
                        []

                })
            );


            return [];

        }

    };
/*
=================================================
CARREGAR VALORES DOS COMPLEMENTOS EXISTENTES
=================================================
*/

useEffect(() => {

    const ids =
        new Set();


    ambientes.forEach(
        ambiente => {

            (
                ambiente.itens ||
                []
            ).forEach(
                item => {

                    (
                        item.complementos ||
                        []
                    ).forEach(
                        complemento => {

                            if (
                                complemento?.item_id
                            ) {

                                ids.add(
                                    String(
                                        complemento.item_id
                                    ).trim()
                                );

                            }

                        }
                    );

                }
            );

        }
    );


    ids.forEach(
        id => {

            carregarValoresComplemento(
                id
            );

        }
    );

}, [
    ambientes
]);
   /*
=================================================
VALORES DISPONÍVEIS DO COMPLEMENTO
=================================================

O complemento NÃO depende do MDF.

Retorna somente as combinações que foram
carregadas especificamente para o item do
complemento.
=================================================
*/

const obterValoresComplemento =
    (
        complemento
    ) => {

        if (
            !complemento?.item_id
        ) {

            return [];

        }


        const chave =
            String(
                complemento.item_id
            ).trim();


        return (
            valoresComplementos[
                chave
            ] || []
        );

    };
    /*
=================================================
SELECIONAR ITEM DO COMPLEMENTO
=================================================
*/

const selecionarItemComplemento =
    async (
        ambienteId,
        itemId,
        complementoId,
        complementoItemId
    ) => {

        const baseComplemento =
            itensComplementares.find(
                item =>
                    String(
                        item.id
                    ) ===
                    String(
                        complementoItemId
                    )
            );


        /*
        =========================================
        CARREGA AS COMBINAÇÕES DO COMPLEMENTO
        =========================================
        */

        await carregarValoresComplemento(
            complementoItemId
        );


        setAmbientes(
            atual =>
                atual.map(
                    ambiente => {

                        if (
                            ambiente.id !==
                            ambienteId
                        ) {

                            return ambiente;

                        }


                        return {

                            ...ambiente,

                            itens:
                                ambiente.itens.map(
                                    item => {

                                        if (
                                            item.id !==
                                            itemId
                                        ) {

                                            return item;

                                        }


                                        return {

                                            ...item,

                                            complementos:
                                                (
                                                    item.complementos ||
                                                    []
                                                ).map(
                                                    complemento => {

                                                        if (
                                                            complemento.id !==
                                                            complementoId
                                                        ) {

                                                            return complemento;

                                                        }


                                                        return {

                                                            ...complemento,

                                                            item_id:
                                                                baseComplemento?.id ||
                                                                "",

                                                            item_nome:
                                                                baseComplemento?.nome ||
                                                                "",

                                                            item_descricao:
                                                                baseComplemento?.descricao ||
                                                                "",

                                                            padrao_medicao:
                                                                baseComplemento?.padrao_medicao ||
                                                                "",

                                                            cor_complexidade_id:
                                                                "",

                                                            cor_complexidade_cor:
                                                                "",

                                                            cor_complexidade_nivel:
                                                                "",

                                                            valor_m2:
                                                                0

                                                        };

                                                    }
                                                )

                                        };

                                    }
                                )

                        };

                    }
                )
        );

        // Renova o vencimento da proposta
        // para sete dias à frente.
        renovarDataVencimento();

    };
   /*
=================================================
SELECIONAR COMPLEXIDADE DO COMPLEMENTO
=================================================
*/

const selecionarComplexidadeComplemento =
    (
        ambienteId,
        itemId,
        complementoId,
        complementoItemId,
        valorId
    ) => {

        const chave =
            String(
                complementoItemId
            ).trim();


        const valores =
            valoresComplementos[
                chave
            ] || [];


        const registro =
            valores.find(
                valor =>
                    String(
                        valor?.id ?? ""
                    ).trim() ===
                    String(
                        valorId ?? ""
                    ).trim()
            );


        setAmbientes(
            atual =>
                atual.map(
                    ambiente => {

                        if (
                            ambiente.id !==
                            ambienteId
                        ) {

                            return ambiente;

                        }


                        return {

                            ...ambiente,

                            itens:
                                ambiente.itens.map(
                                    item => {

                                        if (
                                            item.id !==
                                            itemId
                                        ) {

                                            return item;

                                        }


                                        return {

                                            ...item,

                                            complementos:
                                                (
                                                    item.complementos ||
                                                    []
                                                ).map(
                                                    complemento => {

                                                        if (
                                                            complemento.id !==
                                                            complementoId
                                                        ) {

                                                            return complemento;

                                                        }


                                                        if (
                                                            !registro
                                                        ) {

                                                            return {

                                                                ...complemento,

                                                                cor_complexidade_id:
                                                                    "",

                                                                cor_complexidade_cor:
                                                                    "",

                                                                cor_complexidade_nivel:
                                                                    "",

                                                                valor_m2:
                                                                    0

                                                            };

                                                        }


                                                        return {

                                                            ...complemento,

                                                            cor_complexidade_id:
                                                                registro.id,

                                                            cor_complexidade_cor:
                                                                Number(
                                                                    registro.cor
                                                                ),

                                                            cor_complexidade_nivel:
                                                                Number(
                                                                    registro.complexidade
                                                                ),

                                                            valor_m2:
                                                                getValorBase(
                                                                    registro
                                                                )

                                                        };

                                                    }
                                                )

                                        };

                                    }
                                )

                        };

                    }
                )
          );

        // Renova o vencimento da proposta
        // para sete dias à frente.
        renovarDataVencimento();

    };

    

    /*
    =================================================
    ATIVAR / DESATIVAR COMPLEMENTOS
    =================================================
    */

    const alternarComplementos =
        (
            ambienteId,
            itemId,
            ativo
        ) => {

            setAmbientes(
                atual =>
                    atual.map(
                        ambiente => {

                            if (
                                ambiente.id !==
                                ambienteId
                            ) {

                                return ambiente;

                            }


                            return {

                                ...ambiente,

                                itens:
                                    ambiente.itens.map(
                                        item => {

                                            if (
                                                item.id !==
                                                itemId
                                            ) {

                                                return item;

                                            }


                                            if (
                                                ativo
                                            ) {

                                                const complementos =
                                                    Array.isArray(
                                                        item.complementos
                                                    ) &&
                                                    item.complementos.length > 0

                                                        ? item.complementos

                                                        : [
                                                            novoComplemento()
                                                        ];


                                                return {

                                                    ...item,

                                                    possui_complementos:
                                                        true,

                                                    complementos

                                                };

                                            }


                                            return {

                                                ...item,

                                                possui_complementos:
                                                    false,

                                                complementos:
                                                    []

                                            };

                                        }
                                    )

                            };

                        }
                    )
            );

            // Renova o vencimento da proposta
            // para sete dias à frente.
            renovarDataVencimento();

        };


    /*
    =================================================
    SELECIONAR COMPLEXIDADE DO ITEM PRINCIPAL
    =================================================
    */

    const selecionarComplexidade =
        (
            ambienteId,
            itemId,
            valorId
        ) => {

            const registro =
                valoresBase.find(
                    valor =>
                        valor.id ===
                        valorId
                );


            setAmbientes(
                atual =>
                    atual.map(
                        ambiente => {

                            if (
                                ambiente.id !==
                                ambienteId
                            ) {

                                return ambiente;

                            }


                            return {

                                ...ambiente,

                                itens:
                                    ambiente.itens.map(
                                        item => {

                                            if (
                                                item.id !==
                                                itemId
                                            ) {

                                                return item;

                                            }


                                            if (
                                                !registro
                                            ) {

                                                return {

                                                    ...item,

                                                    cor_complexidade_id:
                                                        "",

                                                    cor_complexidade_cor:
                                                        "",

                                                    cor_complexidade_nivel:
                                                        "",

                                                    valor_m2:
                                                        0

                                                };

                                            }


                                            return {

                                                ...item,

                                                cor_complexidade_id:
                                                    registro.id,

                                                cor_complexidade_cor:
                                                    Number(
                                                        registro.cor
                                                    ),

                                                cor_complexidade_nivel:
                                                    Number(
                                                        registro.complexidade
                                                    ),

                                                valor_m2:
                                                    getValorBase(
                                                        registro
                                                    )

                                            };

                                        }
                                    )

                            };

                        }
                    )
            );

            // Renova o vencimento da proposta
            // para sete dias à frente.
            renovarDataVencimento();

        };

/*
=================================================
RESTAURAR IDS DE COR / COMPLEXIDADE
=================================================

Versões antigas podem guardar a cor e a complexidade,
mas não o ID da combinação. O sistema reconstrói apenas
os IDs ausentes e preserva qualquer seleção já definida.
=================================================
*/

useEffect(() => {

    if (!ambientes.length) {
        return;
    }

    const ids =
        new Set();

    ambientes.forEach(
        ambiente => {
            (ambiente.itens || []).forEach(
                item => {
                    if (item?.base_item_id) {
                        ids.add(
                            String(
                                item.base_item_id
                            ).trim()
                        );
                    }
                }
            );
        }
    );

    ids.forEach(
        id => {
            garantirValoresItemBase(
                id
            );
        }
    );

    if (!valoresBase.length) {
        return;
    }

    setAmbientes(atual => {

        let mudou = false;

        const proximo = atual.map(
            ambiente => ({
                ...ambiente,
                itens: (ambiente.itens || []).map(
                    item => {

                        if (
                            item.cor_complexidade_id ||
                            !item.base_item_id ||
                            item.mdf_cor === "" ||
                            item.cor_complexidade_cor === "" ||
                            item.cor_complexidade_nivel === ""
                        ) {
                            return item;
                        }

                        const corMdf =
                            getColorNumber(item.mdf_cor);

                        const corSelecionada =
                            getColorNumber(
                                item.cor_complexidade_cor
                            );

                        const registro =
                            valoresBase.find(
                                valor =>
                                    String(valor.item_id) ===
                                        String(item.base_item_id) &&
                                    getColorNumber(valor.cor) ===
                                        corMdf &&
                                    getColorNumber(valor.cor) ===
                                        corSelecionada &&
                                    Number(valor.complexidade) ===
                                        Number(item.cor_complexidade_nivel)
                            );

                        if (!registro) {
                            return item;
                        }

                        mudou = true;

                        return {
                            ...item,
                            cor_complexidade_id:
                                registro.id
                        };
                    }
                )
            })
        );

        return mudou
            ? proximo
            : atual;

    });

}, [ambientes, valoresBase]);

useEffect(() => {

    if (!Object.keys(valoresComplementos).length) {
        return;
    }

    setAmbientes(atual => {

        let mudou = false;

        const proximo = atual.map(
            ambiente => ({
                ...ambiente,
                itens: (ambiente.itens || []).map(
                    item => ({
                        ...item,
                        complementos:
                            (item.complementos || []).map(
                                complemento => {

                                    if (
                                        complemento.cor_complexidade_id ||
                                        !complemento.item_id ||
                                        complemento.cor_complexidade_cor === "" ||
                                        complemento.cor_complexidade_nivel === ""
                                    ) {
                                        return complemento;
                                    }

                                    const valores =
                                        valoresComplementos[
                                            String(
                                                complemento.item_id
                                            ).trim()
                                        ] || [];

                                    const registro =
                                        valores.find(
                                            valor =>
                                                getColorNumber(valor.cor) ===
                                                    getColorNumber(complemento.cor_complexidade_cor) &&
                                                Number(valor.complexidade) ===
                                                    Number(complemento.cor_complexidade_nivel)
                                        );

                                    if (!registro) {
                                        return complemento;
                                    }

                                    mudou = true;

                                    return {
                                        ...complemento,
                                        cor_complexidade_id:
                                            registro.id
                                    };
                                }
                            )
                    })
                )
            })
        );

        return mudou
            ? proximo
            : atual;

    });

}, [valoresComplementos]);

/*
=================================================
CÁLCULOS
=================================================
*/

const ambientesCalculados =
    useMemo(
        () =>
            ambientes.map(
                ambiente => ({

                    ...ambiente,

                    itens:
                        ambiente.itens.map(
                            item => {

                                /*
                                ==============================
                                M²
                                ==============================
                                */

                                const m2 =
                                    calcularM2(
                                        item
                                    );


                                /*
                                ==============================
                                QUANTIDADE
                                ==============================
                                */

                                const quantidade =
                                    Math.max(
                                        0,
                                        numberValue(
                                            item.quantidade
                                        )
                                    );


                                /*
                                ==============================
                                M² TOTAL
                                ==============================
                                */

                                const m2TotalAutomatico =
    m2 *
    quantidade;

const m2Total =
    item.m2_total_manual !== null &&
    item.m2_total_manual !== undefined &&
    item.m2_total_manual !== ""
        ? numberValue(item.m2_total_manual)
        : m2TotalAutomatico;

                                /*
                                ==============================
                                VALOR DO M² DO ITEM PRINCIPAL
                                ==============================
                                */

                                const valorM2 =
                                    numberValue(
                                        item.valor_m2
                                    );


                                /*
                                ==============================
                                SOMA DOS COMPLEMENTOS
                                ==============================
                                */

                                const valorM2Complementos =
                                    (
                                        item.complementos ||
                                        []
                                    ).reduce(
                                        (
                                            total,
                                            complemento
                                        ) =>
                                            total +
                                            numberValue(
                                                complemento.valor_m2
                                            ),
                                        0
                                    );


                                /*
                                ==============================
                                VALOR FINAL DO M²
                                ==============================
                                */

                                const valorFinalM2 =
                                    valorM2 +
                                    valorM2Complementos;


                                /*
                                =====================================================
                                DESCONTO / ADICIONAL
                                =====================================================
                                */

                                const descontoAdicional =
                                    numberValue(
                                        item.desconto_adicional
                                    );


                                /*
                                =====================================================
                                VALOR COM DESCONTO / ADICIONAL
                                =====================================================
                                */

                                const valorComDescontoAdicional =
                                    valorFinalM2 +
                                    descontoAdicional;


                                /*
                                =====================================================
                                VALOR UNITÁRIO
                                =====================================================
                                */

                                const valorUnitario =
                                    m2Total *
                                    valorComDescontoAdicional;


                                /*
                                =====================================================
                                LED
                                =====================================================
                                */

                                const quantidadeLed =
                                    item.possui_led
                                        ? Math.min(
                                            MAX_LED,
                                            Math.max(
                                                0,
                                                numberValue(
                                                    item.quantidade_led
                                                )
                                            )
                                        )
                                        : 0;


                                const valorLed =
                                    quantidadeLed *
                                    VALOR_POR_LED;


                                /*
                                =====================================================
                                METALON
                                =====================================================
                                */

                                const quantidadeMetalon =
                                    item.possui_metalon
                                        ? Math.min(
                                            MAX_METALON,
                                            Math.max(
                                                0,
                                                numberValue(
                                                    item.quantidade_metalon
                                                )
                                            )
                                        )
                                        : 0;


                                const valorMetalon =
                                    quantidadeMetalon *
                                    VALOR_POR_METALON;


                                /*
                                =====================================================
                                VALOR MÍNIMO DA PROPOSTA ALME
                                =====================================================
                                */

                            const valorMinimoPropostaAlmeBase =
    valorUnitario +
    valorLed +
    valorMetalon;

const valorMinimoPropostaAlmeAutomatico =
    valorMinimoPropostaAlmeBase *
    multiplicador;

const valorMinimoPropostaAlme =
    item.valor_minimo_proposta_manual !== null &&
    item.valor_minimo_proposta_manual !== undefined &&
    item.valor_minimo_proposta_manual !== ""
        ? numberValue(
            item.valor_minimo_proposta_manual
        )
        : valorMinimoPropostaAlmeAutomatico;

                                /*
                                =====================================================
                                VALOR PARA MEMORIAL DESCRITIVO
                                =====================================================

                                Valor mínimo da proposta ALME × 0,98
                                */

                                const valorMemorialDescritivo =
                                    valorMinimoPropostaAlme *
                                    0.98;


                                /*
                                =====================================================
                                OVER DO ANALISTA
                                =====================================================
                                */

                                const overAnalistaPercentual =
                                    Math.max(
                                        0,
                                        numberValue(
                                            item.over_analista_percentual
                                        )
                                    );


                                /*
                                =====================================================
                                VALOR COM OVER DO ANALISTA
                                =====================================================

                                Valor mínimo da proposta ALME × 100
                                /
                                (100 - percentual × 100)
                                */

                                const divisorOverAnalista =
                                    100 -
                                    (
                                        overAnalistaPercentual *
                                        100
                                    );


                                const valorComOverAnalista =
                                    divisorOverAnalista > 0
                                        ? (
                                            valorMinimoPropostaAlme *
                                            100
                                        ) /
                                        divisorOverAnalista
                                        : 0;


                                /*
                                =====================================================
                                OVER PARA O ANALISTA
                                =====================================================

                                Valor com over do analista
                                ×
                                percentual
                                */

                                const overAnalista =
                                    valorComOverAnalista *
                                    overAnalistaPercentual;


                                /*
                                =====================================================
                                RT DO ARQUITETO
                                =====================================================
                                */

                                const rtArquitetoPercentual =
                                    Math.max(
                                        0,
                                        numberValue(
                                            item.rt_arquiteto_percentual
                                        )
                                    );


                                /*
                                =====================================================
                                VALOR COM RT
                                =====================================================

                                Valor com over do analista × 100
                                /
                                (100 - percentual RT × 100)
                                */

                                const divisorRt =
                                    100 -
                                    (
                                        rtArquitetoPercentual *
                                        100
                                    );


                                const valorComRt =
                                    divisorRt > 0
                                        ? (
                                            valorComOverAnalista *
                                            100
                                        ) /
                                        divisorRt
                                        : 0;


                                /*
                                =====================================================
                                RT
                                =====================================================

                                Valor com RT
                                ×
                                percentual RT
                                */

                                const rt =
                                    valorComRt *
                                    rtArquitetoPercentual;
/*
=====================================================
VALOR COM RT ARREDONDADO
=====================================================

Arredondamento para a dezena mais próxima.
Exemplo:
1581,63 → 1580,00
*/

const valorComRtArredondado =
    Math.round(
        valorComRt / 10
    ) * 10;

                                return {

                                    ...item,

                                    calculadoM2:
                                        m2,

                                    calculadoM2Total:
                                        m2Total,

                                    calculadoValorM2:
                                        valorM2,

                                    calculadoValorM2Complementos:
                                        valorM2Complementos,

                                    calculadoValorFinalM2:
                                        valorFinalM2,

                                    calculadoValorUnitario:
                                        valorUnitario,

                                    calculadoQuantidadeLed:
                                        quantidadeLed,

                                    calculadoValorLed:
                                        valorLed,

                                    calculadoQuantidadeMetalon:
                                        quantidadeMetalon,

                                    calculadoValorMetalon:
                                        valorMetalon,


calculadoValorMinimoPropostaAlmeBase:
    valorMinimoPropostaAlmeBase,

                                    calculadoValorMinimoPropostaAlme:
                                        valorMinimoPropostaAlme,

                                    /*
                                    =============================================
                                    MEMORIAL
                                    =============================================
                                    */

                                    calculadoValorMemorialDescritivo:
                                        valorMemorialDescritivo,

                                    /*
                                    =============================================
                                    OVER ANALISTA
                                    =============================================
                                    */

                                    calculadoOverAnalistaPercentual:
                                        overAnalistaPercentual,

                                    calculadoValorComOverAnalista:
                                        valorComOverAnalista,

                                    calculadoOverAnalista:
                                        overAnalista,

                                    /*
                                    =============================================
                                    RT
                                    =============================================
                                    */

                                    calculadoRtArquitetoPercentual:
                                        rtArquitetoPercentual,

                                    calculadoValorComRt:
                                        valorComRt,

                                    calculadoRt:
                                        rt,
calculadoValorComRtArredondado:
    valorComRtArredondado,
                                    calculadoDescontoAdicional:
                                        descontoAdicional,

                                    calculadoValorComDescontoAdicional:
                                        valorComDescontoAdicional

                                };

                            }
                        )

                })
            ),
        [
           ambientes,
        multiplicador
        ]
    );



    /*
    =================================================
    TOTAIS
    =================================================
    */

    const totalItens =
        ambientesCalculados.reduce(
            (
                total,
                ambiente
            ) =>
                total +
                ambiente.itens.length,
            0
        );

/*
=================================================
TOTAIS DO PAINEL
=================================================
*/

const totaisColunas = useMemo(() => {

    return ambientesCalculados.reduce(
        (
            totais,
            ambiente
        ) => {

            ambiente.itens.forEach(
                item => {

                    totais.valorUnitario +=
                        numberValue(
                            item.calculadoValorUnitario
                        );

                    totais.valorComDescontoAdicional +=
                        numberValue(
                            item.calculadoValorComDescontoAdicional
                        );

                    totais.valorMinimoPropostaAlme +=
                        numberValue(
                            item.calculadoValorMinimoPropostaAlme
                        );

                    totais.valorMemorialDescritivo +=
                        numberValue(
                            item.calculadoValorMemorialDescritivo
                        );

                    totais.valorComOverAnalista +=
                        numberValue(
                            item.calculadoValorComOverAnalista
                        );

                    totais.overAnalista +=
                        numberValue(
                            item.calculadoOverAnalista
                        );

                    totais.valorComRt +=
                        numberValue(
                            item.calculadoValorComRt
                        );

                    totais.rt +=
                        numberValue(
                            item.calculadoRt
                        );

                    totais.valorComRtArredondado +=
                        numberValue(
                            item.calculadoValorComRtArredondado
                        );

                }
            );

            return totais;

        },
        {
            valorUnitario: 0,
            valorComDescontoAdicional: 0,
            valorMinimoPropostaAlme: 0,
            valorMemorialDescritivo: 0,
            valorComOverAnalista: 0,
            overAnalista: 0,
            valorComRt: 0,
            rt: 0,
            valorComRtArredondado: 0
        }
    );

}, [ambientesCalculados]);


/*
=================================================
VALORES DO RESUMO FINANCEIRO DO PAINEL
=================================================

No painel, o RT usa o percentual que mais se repete
entre os itens aplicado ao total com RT arredondado.
O over é o restante após descontar o RT e o mínimo
da proposta ALME.
=================================================
*/

const resumoFinanceiroPainel = useMemo(() => {

    const frequenciasPercentualRt = new Map();

    ambientesCalculados.forEach(ambiente => {
        ambiente.itens.forEach(item => {
            const percentual = Number(
                numberValue(item.calculadoRtArquitetoPercentual).toFixed(8)
            );
            const chave = String(percentual);
            const atual = frequenciasPercentualRt.get(chave);

            frequenciasPercentualRt.set(chave, {
                percentual,
                quantidade: (atual?.quantidade || 0) + 1
            });
        });
    });

    const percentualRtMaisFrequente = [...frequenciasPercentualRt.values()]
        .reduce((maisFrequente, atual) =>
            !maisFrequente || atual.quantidade > maisFrequente.quantidade
                ? atual
                : maisFrequente,
        null)?.percentual || 0;

    const valorComRtArredondado = numberValue(
        totaisColunas.valorComRtArredondado
    );
    const valorRt = Math.round(
        (valorComRtArredondado * percentualRtMaisFrequente + Number.EPSILON) * 100
    ) / 100;
    const overParaAnalista = Math.round(
        (valorComRtArredondado - valorRt - numberValue(
            totaisColunas.valorMinimoPropostaAlme
        ) + Number.EPSILON) * 100
    ) / 100;

    return {
        percentualRtMaisFrequente,
        valorRt,
        overParaAnalista
    };

}, [ambientesCalculados, totaisColunas]);



/*
=================================================
NEGOCIAÇÃO DE OVER FINAL
=================================================
*/

/*
=================================================
SOMA DO VALOR QUE JÁ EXISTE ATÉ O RT
=================================================

O Valor Final Desejado deve partir do valor que já
existe com o RT calculado. O Over Final será apenas
o acréscimo necessário para chegar ao valor informado.
=================================================
*/

const valorComRtTotal = useMemo(() => {

    return ambientesCalculados.reduce(
        (total, ambiente) =>
            total +
            ambiente.itens.reduce(
                (subtotal, item) =>
                    subtotal +
                    numberValue(
                        item.calculadoValorComRt
                    ),
                0
            ),
        0
    );

}, [ambientesCalculados]);


const percentualOverFinal = useMemo(() => {

    if (
        Number(versaoAtual) < 2 ||
        !overFinalAplicado
    ) {
        return 0;
    }

    // Depois da primeira aplicação, o percentual passa a ser uma
    // referência fixa da versão. A entrada de novos itens não o reduz.
    const percentualCongelado = ambientes
        .flatMap(ambiente => ambiente.itens || [])
        .find(item =>
            item.over_final_percentual_base !== undefined &&
            item.over_final_percentual_base !== null &&
            item.over_final_percentual_base !== ""
        )?.over_final_percentual_base;

    if (percentualCongelado !== undefined) {
        return Math.max(0, numberValue(percentualCongelado));
    }

    const valorSolicitado =
        numberValue(
            valorFinalDesejado
        );

    if (
        valorSolicitado <= 0 ||
        valorComRtTotal <= 0
    ) {
        return 0;
    }

    /*
    =================================================
    DILUIÇÃO PROPORCIONAL DO OVER FINAL
    =================================================

    O percentual agora é calculado sobre o valor que
    já existe em cada item até o RT.

    Exemplo:

    Valor com RT total = R$ 10.000,00
    Valor final desejado = R$ 12.000,00

    Percentual = 20%

    Cada item recebe exatamente +20% sobre o seu
    próprio Valor com RT.
    =================================================
    */

    return (
        valorSolicitado -
        valorComRtTotal
    ) / valorComRtTotal;

}, [
    versaoAtual,
    overFinalAplicado,
    valorFinalDesejado,
    valorComRtTotal,
    ambientes
]);


/*
=================================================
DADOS DO OVER FINAL POR ITEM
=================================================

Este bloco concentra o cálculo para que a coluna
da tabela e os totais utilizem exatamente os
mesmos valores.

Depois do arredondamento individual para dezenas,
a diferença restante é redistribuída em blocos de
R$ 10 para fechar exatamente o Valor Final Desejado
quando o valor solicitado for compatível com esse
arredondamento.
=================================================
*/

const dadosOverFinalPorItem = useMemo(() => {

    const itens = [];

    ambientesCalculados.forEach(
        ambiente => {

            ambiente.itens.forEach(
                item => {

                    const valorMinimo =
                        numberValue(
                            item.calculadoValorMinimoPropostaAlme
                        );

                    const valorComRt =
                        numberValue(
                            item.calculadoValorComRt
                        );

                    const rtPercentual =
                        numberValue(
                            item.calculadoRtArquitetoPercentual
                        );

                    // Cada item conserva sua própria diluição.
                    // Itens antigos usam o preço congelado no momento
                    // da aplicação; itens novos usam o percentual-base
                    // registrado quando foram adicionados.
                    const percentualItem =
                        item.over_final_novo
                            ? Math.max(0, numberValue(item.over_final_percentual_base))
                            : item.over_final_percentual_base !== undefined &&
                              item.over_final_percentual_base !== null &&
                              item.over_final_percentual_base !== ""
                                ? Math.max(0, numberValue(item.over_final_percentual_base))
                                : percentualOverFinal;

                    const valorMaisOverFinal =
                        valorComRt * (1 + (overFinalAplicado ? percentualItem : 0));

                   
const precoCalculado =
    Math.round(valorMaisOverFinal / 10) * 10;

const temPrecoCongelado =
    item.over_final_preco_final_travado !== null &&
    item.over_final_preco_final_travado !== undefined &&
    item.over_final_preco_final_travado !== "" &&
    Number.isFinite(Number(item.over_final_preco_final_travado));

const precoCongelado =
    !item.over_final_novo && temPrecoCongelado
        ? numberValue(item.over_final_preco_final_travado)
        : null;



const valorComRtBase =
    item.over_final_valor_com_rt_base !== null &&
    item.over_final_valor_com_rt_base !== undefined &&
    item.over_final_valor_com_rt_base !== ""
        ? numberValue(item.over_final_valor_com_rt_base)
        : null;

const valorRealmenteAlteradoNaV3 =
    Number(versaoAtual) >= 3 &&
    !item.over_final_novo &&
    temPrecoCongelado &&
    valorComRt > 0 &&
    valorComRtBase !== null &&
    Math.abs(valorComRt - valorComRtBase) > 0.01;

const possuiDescontoOuAdicional =
    numberValue(item.calculadoDescontoAdicional) !== 0;

const deveAtualizarPrecoPeloOver =
    Number(versaoAtual) >= 3 &&
    possuiDescontoOuAdicional &&
    valorComRt > 0 &&
    (valorComRtBase === null || Math.abs(valorComRt - valorComRtBase) > 0.01);

const precoFinalTodos =
    deveAtualizarPrecoPeloOver || valorRealmenteAlteradoNaV3
        ? precoCalculado
        : overFinalAplicado && precoCongelado !== null
            ? precoCongelado
            : precoCalculado;



                    const overNegociado =
                        precoFinalTodos - valorComRt;

                    itens.push({

                        chave:
                            `${ambiente.id}::${item.id}`,

                        valorMinimo,

                        valorComRt,

                        rtPercentual,

                        overNegociado,

                        valorMaisOverFinal,

                        precoFinalTodos

                    });

                }
            );

        }
    );

    // Não redistribuímos diferenças entre todos os itens aqui.
    // Os preços já aplicados ficam congelados; somente os novos
    // itens recebem o percentual-base e entram como acréscimo.

    const resultado = {};

    itens.forEach(
        item => {

            resultado[item.chave] = {

                ...item,

                rtFinal:
                    item.precoFinalTodos *
                    item.rtPercentual

            };

        }
    );

    return resultado;

}, [
    ambientesCalculados,
    overFinalAplicado,
    percentualOverFinal,
    valorFinalDesejado
]);


/*
=================================================
ATUALIZAR O VALOR DESEJADO PELO PREÇO DO ITEM NOVO
=================================================

Cada item adicionado depois da aplicação do Over Final
recebe o percentual que estava vigente antes de sua inclusão.
O seu preço é calculado de forma independente:

    Valor com RT × (1 + percentual anterior)

Depois, arredondamos para a dezena mais próxima, seguindo
a mesma regra da coluna "Preço final de todos".

Assim, o novo item acrescenta somente o próprio preço ao
Valor Final Desejado. Ele não é precificado usando um percentual
que já caiu por ter entrado no total, nem recebe uma parcela
do valor que já pertencia aos itens antigos.
=================================================
*/
useEffect(() => {

    const precosProcessados =
        precosProcessadosNovosItensRef.current;

    if (
        Number(versaoAtual) < 2 ||
        !overFinalAplicado
    ) {
        precosProcessados.clear();
        return;
    }

    const itensCalculadosPorId = new Map();

    ambientesCalculados.forEach(ambiente => {
        ambiente.itens.forEach(item => {
            itensCalculadosPorId.set(item.id, item);
        });
    });

    // Remove assinaturas de itens que já não existem no orçamento.
    const idsAtuais = new Set(itensCalculadosPorId.keys());
    for (const itemId of precosProcessados.keys()) {
        if (!idsAtuais.has(itemId)) {
            precosProcessados.delete(itemId);
        }
    }

    let houveAtualizacao = false;

    const ambientesAtualizados = ambientes.map(ambiente => {

        let ambienteAlterado = false;

        
const itensAtualizados = ambiente.itens.map(item => {

    // Na V2, mantemos o comportamento anterior:
    // somente itens novos são recalculados.
    // A partir da V3, itens antigos também podem ser
    // recalculados quando o Valor com RT mudar.
    if (!item.over_final_novo) {
    return item;
}


   


            const itemCalculado = itensCalculadosPorId.get(item.id);
            const valorComRt = Math.max(
                0,
                numberValue(itemCalculado?.calculadoValorComRt)
            );

            const precoAnterior = Math.max(
                0,
                numberValue(item.over_final_preco_contabilizado)
            );

            // Se o usuário limpar a seleção ou deixar o item sem valor,
            // removemos do alvo o preço que havia sido contabilizado.
            if (!item.base_item_id || valorComRt <= 0) {

                const tinhaRegistro =
                    precoAnterior >= 0.01 ||
                    Boolean(item.over_final_valor_com_rt_processado);

                if (!tinhaRegistro) {
                    return item;
                }

                precosProcessados.delete(item.id);
                houveAtualizacao = true;
                ambienteAlterado = true;

                return {
                    ...item,
                    over_final_preco_contabilizado: 0,
                    over_final_valor_com_rt_processado: ""
                };
            }

            const percentualBase = Math.max(
                0,
                numberValue(item.over_final_percentual_base)
            );

            const assinatura =
                `${valorComRt.toFixed(6)}|${percentualBase.toFixed(8)}`;

            // A mudança automática do Valor Final Desejado não deve
            // disparar novamente o cálculo do mesmo item.
            if (
                item.over_final_valor_com_rt_processado === assinatura ||
                precosProcessados.get(item.id) === assinatura
            ) {
                return item;
            }

            // Mesmo cálculo da coluna, porém usando o percentual congelado
            // antes da inclusão do item no orçamento.
            const precoFinalTodosAtual = Math.max(
                0,
                Math.round(
                    (
                        valorComRt *
                        (1 + percentualBase)
                    ) / 10
                ) * 10
            );

            // Atualiza a referência antes dos setters para evitar duplicidade
            // em execuções repetidas do efeito no React Strict Mode.
            precosProcessados.set(item.id, assinatura);
            houveAtualizacao = true;
            ambienteAlterado = true;

            
return {
    ...item,

    // Itens novos continuam atualizando seu valor contabilizado.
    over_final_preco_contabilizado:
        item.over_final_novo
            ? precoFinalTodosAtual
            : item.over_final_preco_contabilizado,

    // Itens antigos atualizam seu preço congelado
    // somente quando o Valor com RT mudar.
    over_final_preco_final_travado:
        !item.over_final_novo && Number(versaoAtual) >= 3
            ? precoFinalTodosAtual
            : item.over_final_preco_final_travado,

    // Registra a nova referência para não recalcular
    // repetidamente o mesmo valor.
    over_final_valor_com_rt_processado: assinatura
};


        });

        return ambienteAlterado
            ? {
                ...ambiente,
                itens: itensAtualizados
            }
            : ambiente;

    });

    if (!houveAtualizacao) {
        return;
    }

    setAmbientes(ambientesAtualizados);

}, [
    ambientesCalculados,
    ambientes,
    overFinalAplicado,
    percentualOverFinal,
    valorFinalDesejado,
    versaoAtual
]);

/*
=================================================
VALOR FINAL DESEJADO 2 — SOMA REAL DOS PREÇOS FINAIS
=================================================

O Valor Final Desejado 2 é exatamente a soma da coluna
"Preço final de todos" de todos os itens, antigos e novos.
Os antigos usam o preço travado na aplicação inicial.
Os novos usam o mesmo percentual-base congelado quando
foram adicionados. Ao adicionar/remover/editar um item novo,
a soma acompanha o preço efetivo exibido na própria linha.
=================================================
*/
const valorFinalDesejado2 = useMemo(() => {

    if (!overFinalAplicado) {
        return null;
    }

    const total = Object.values(dadosOverFinalPorItem).reduce(
        (soma, item) => soma + Math.max(0, numberValue(item.precoFinalTodos)),
        0
    );

    return Math.round((total + Number.EPSILON) * 100) / 100;

}, [dadosOverFinalPorItem, overFinalAplicado]);

const valorFinalDesejadoEfetivo =
    valorFinalDesejado2 !== null
        ? valorFinalDesejado2
        : numberValue(valorFinalDesejado);

/*
=================================================
TOTAIS DO OVER FINAL
=================================================
*/

const totaisOverFinal = useMemo(() => {

    const totais = {
        overNegociado: 0,
        valorMaisOverFinal: 0,
        precoFinalTodos: 0,
        rtFinal: 0
    };

    Object.values(
        dadosOverFinalPorItem
    ).forEach(
        item => {

            totais.overNegociado +=
                numberValue(
                    item.overNegociado
                );

            totais.valorMaisOverFinal +=
                numberValue(
                    item.valorMaisOverFinal
                );

            totais.precoFinalTodos +=
                numberValue(
                    item.precoFinalTodos
                );

            totais.rtFinal +=
                numberValue(
                    item.rtFinal
                );

        }
    );

    const valorTotalAdicionado =
        overFinalAplicado
            ? Math.max(
                0,
                numberValue(
                    valorFinalDesejadoEfetivo
                ) -
                numberValue(
                    valorComRtTotal
                )
            )
            : 0;

    const overTotal =
        totais.precoFinalTodos -
        numberValue(
            totaisColunas
                .valorMinimoPropostaAlme
        ) -
        totais.rtFinal;

    return {
        ...totais,
        overTotal,
        valorTotalAdicionado
    };

}, [
    dadosOverFinalPorItem,
    overFinalAplicado,
    valorFinalDesejadoEfetivo,
    valorComRtTotal,
    totaisColunas
]);

/*
=================================================
VALOR BASE PARA O CRONOGRAMA DAS OBSERVAÇÕES
=================================================

Quando o Over Final estiver aplicado:
    usa Soma de todos preço final de todos.

Quando o Over Final não estiver aplicado:
    usa Soma de todos Valor com RT arredondado.
=================================================
*/

const valorBaseCronogramaObservacoes =
    overFinalAplicado &&
    numberValue(
        totaisOverFinal.precoFinalTodos
    ) > 0
        ? numberValue(
            totaisOverFinal.precoFinalTodos
        )
        : numberValue(
            totaisColunas
                .valorComRtArredondado
        );

        /*
=================================================
ATUALIZAR CRONOGRAMA DAS OBSERVAÇÕES
=================================================
*/

useEffect(() => {

    const novoCronograma =
        obterCronogramaObservacoes(
            valorBaseCronogramaObservacoes
        );

    const marcador =
        "Atrasos nas liberações de medições podem gerar acréscimo no prazo final de entrega do projeto.";

    setOrcamento(atual => {

        const textoAtual =
            atual.observacoes || "";

        const posicaoMarcador =
            textoAtual.indexOf(
                marcador
            );

        if (
            posicaoMarcador === -1
        ) {

            return atual;

        }

        const textoFixo =
            textoAtual
                .slice(
                    0,
                    posicaoMarcador +
                    marcador.length
                )
                .trimEnd();

        const novoTexto =
            `${textoFixo}

${novoCronograma}`;

        if (
            textoAtual ===
            novoTexto
        ) {

            return atual;

        }

        return {

            ...atual,

            observacoes:
                novoTexto

        };

    });

}, [
    valorBaseCronogramaObservacoes
]);

    /*
    =================================================
    PDF DO ORÇAMENTO
    =================================================
    */

    const gerarPdfOrcamento = async () => {

        try {

            const itensComDados =
                ambientesCalculados.some(
                    ambiente =>
                        ambiente.itens.some(
                            item =>
                                item.base_item_id
                        )
                );

            if (!itensComDados) {
                mostrarAviso("Adicione pelo menos um item da base antes de gerar o PDF.");
                return;
            }

            if (podeEditarPlanilha) {
                const salvou = await salvarOrcamento({ silencioso: true });
                if (!salvou) {
                    return;
                }
            }

            const doc = new jsPDF({
                orientation: "portrait",
                unit: "pt",
                format: "a4"
            });


            const pageWidth =
                doc.internal.pageSize.getWidth();

            const pageHeight =
                doc.internal.pageSize.getHeight();

            const margem = 34;
            const larguraUtil =
                pageWidth - (margem * 2);

            const corMarrom = "#4B2108";
            const corMarromEscuro = "#321505";
            const corDourado = "#D48821";
            const corBege = "#F3E5D2";
            const corBegeClaro = "#FAF7F2";
            const corBorda = "#DCC8B2";
            const corTexto = "#2F2118";
            const corCinza = "#766A61";

           const carregarImagemDataUrl = async url => {
    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(
                `Erro ao carregar imagem. Status: ${response.status}`
            );
        }

        const blob = await response.blob();

        if (!blob.type.includes("image")) {
            throw new Error(
                `O arquivo carregado não é uma imagem. Tipo: ${blob.type}`
            );
        }

        return await new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(
                new Error("Erro ao converter imagem para Data URL.")
            );

            reader.readAsDataURL(blob);
        });

    } catch (error) {
        console.error("Erro ao carregar imagem da capa:", error);
        throw error;
    }
};

            const criarMarcaDataUrl = async () => {

                try {

                    if (
                        document.fonts &&
                        document.fonts.ready
                    ) {
                        await document.fonts.ready;
                    }

                    const logoDataUrl =
                        await carregarImagemDataUrl(
                            logoAlme
                        );

                    const logo =
                        await new Promise(
                            (resolve, reject) => {

                                const image =
                                    new Image();

                                image.onload = () =>
                                    resolve(image);

                                image.onerror = reject;

                                image.src =
                                    logoDataUrl;

                            }
                        );

                    const canvas =
                        document.createElement(
                            "canvas"
                        );

                    canvas.width = 1100;
                    canvas.height = 190;

                    const context =
                        canvas.getContext("2d");

                    context.clearRect(
                        0,
                        0,
                        canvas.width,
                        canvas.height
                    );

                    const alturaLogo = 130;
                    const larguraLogo =
                        logo.width > 0
                            ? alturaLogo *
                              (logo.width / logo.height)
                            : 150;

                    context.drawImage(
                        logo,
                        10,
                        25,
                        larguraLogo,
                        alturaLogo
                    );

                    context.fillStyle =
                        corMarrom;

                    context.font =
    '400 56px "Montserrat", Arial, sans-serif';

                    context.textBaseline =
                        "middle";

                    context.fillText(
                        "ALME MARCENARIA",
                        10 + larguraLogo + 35,
                        95
                    );

                    return canvas.toDataURL(
                        "image/png"
                    );

                } catch (error) {

                    console.error(
                        "Erro ao criar marca do PDF:",
                        error
                    );

                    return null;

                }

            };

            const marcaDataUrl =
                await criarMarcaDataUrl();

             

const criarCapaDataUrl = async () => {
    try {
        const canvas = document.createElement("canvas");

        canvas.width = 1240;
        canvas.height = 1754;

        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error(
                "Não foi possível criar o canvas da capa."
            );
        }

        // Fundo branco
        context.fillStyle = "#FFFFFF";
        context.fillRect(
            0,
            0,
            canvas.width,
            canvas.height
        );

        // Carrega diretamente a imagem importada pelo React
        const imagemCapa = await new Promise((resolve, reject) => {
            const imagem = new Image();

            imagem.onload = () => {
                resolve(imagem);
            };

            imagem.onerror = () => {
                reject(
                    new Error(
                        `Falha ao carregar a imagem da capa: ${imgCapaPdf}`
                    )
                );
            };

            imagem.src = imgCapaPdf;
        });

        // Desenha a imagem ocupando toda a página
       const larguraImagem = 400;
const alturaImagem = 300;

const posicaoX = (canvas.width - larguraImagem) / 2;
const posicaoY = (canvas.height - alturaImagem) / 24;

context.drawImage(
    imagemCapa,
    posicaoX,
    posicaoY,
    larguraImagem,
    alturaImagem
);


// ========================================
// TEXTO INSTITUCIONAL DA CAPA
// ========================================

// Posição e largura do bloco
const margemDireitaTexto = 85;
const larguraMaximaTexto = 460;

const posicaoTextoX =
    canvas.width - margemDireitaTexto;

let posicaoTextoY = 1435;

// Estilo do texto
context.fillStyle = "#2F2118";
context.font = '400 15px "Montserrat", Arial, sans-serif';
context.textAlign = "right";
context.textBaseline = "top";

// Texto de apresentação
const textoApresentacao =
    "O orçamento abaixo representa o início de uma conexão que não deve se limitar à entrega do projeto em questão. Queremos estar ao seu lado como um parceiro além da marcenaria. Nossa experiência, acumulada nos resultados para todos os envolvidos, e este benefício tende a melhorar com a sua participação. Obrigado pela oportunidade e conte com a nossa equipe.";

// Função para quebrar o texto automaticamente
const desenharTextoQuebrado = (
    texto,
    x,
    y,
    larguraMaxima,
    alturaLinha
) => {
    const palavras = texto.split(/\s+/);
    const linhas = [];
    let linhaAtual = "";

    palavras.forEach(palavra => {
        const teste = linhaAtual
            ? `${linhaAtual} ${palavra}`
            : palavra;

        if (
            context.measureText(teste).width > larguraMaxima &&
            linhaAtual
        ) {
            linhas.push(linhaAtual);
            linhaAtual = palavra;
        } else {
            linhaAtual = teste;
        }
    });

    if (linhaAtual) {
        linhas.push(linhaAtual);
    }

    linhas.forEach((linha, indice) => {
        context.fillText(
            linha,
            x,
            y + (indice * alturaLinha)
        );
    });

    return linhas.length * alturaLinha;
};

// Desenha o texto principal
const alturaTexto = desenharTextoQuebrado(
    textoApresentacao,
    posicaoTextoX,
    posicaoTextoY,
    larguraMaximaTexto,
    25
);

// Assinatura
posicaoTextoY += alturaTexto + 25;

context.font = 'italic 16px "Montserrat", Arial, sans-serif';

context.fillText(
    "Time Alme Marcenaria",
    posicaoTextoX,
    posicaoTextoY
);

        return canvas.toDataURL("image/png");

    } catch (error) {
        console.error(
            "Erro ao criar capa do PDF:",
            error
        );

        throw error;
    }
};



const capaDataUrl = await criarCapaDataUrl();

            const formatarMedidaCm = value => {

                const cm =
                    numberValue(value) * 100;

                if (cm <= 0) {
                    return "";
                }

                return Number.isInteger(cm)
                    ? String(cm)
                    : new Intl.NumberFormat(
                        "pt-BR",
                        {
                            maximumFractionDigits: 2
                        }
                    ).format(cm);

            };

            const formatarDimensoesPdf = item => {

                const partes = [];

                const altura =
                    formatarMedidaCm(
                        item.altura
                    );

                const largura =
                    formatarMedidaCm(
                        item.largura
                    );

                const profundidade =
                    formatarMedidaCm(
                        item.profundidade
                    );

                if (altura) {
                    partes.push(`A${altura}`);
                }

                if (largura) {
                    partes.push(`L${largura}`);
                }

                if (profundidade) {
                    partes.push(`P${profundidade}`);
                }

                if (
                    partes.length > 0
                ) {
                    return partes.join("x");
                }

                const comprimento =
                    formatarMedidaCm(
                        item.comprimento
                    );

                const diametro =
                    formatarMedidaCm(
                        item.diametro
                    );

                if (comprimento) {
                    return `C${comprimento}`;
                }

                if (diametro) {
                    return `Ø${diametro}`;
                }

                return "-";

            };

            /*
            =================================================
            COLUNA FINANCEIRA DO PDF
            =================================================

            Quando o Over Final foi aplicado e a soma dos
            Preços finais de todos é maior que R$ 1,00,
            o PDF usa exclusivamente o Preço final de todos.

            Caso contrário, usa o Valor com RT arredondado.
            =================================================
            */

            const temPrecoFinalPdf =
                overFinalAplicado &&
                numberValue(
                    totaisOverFinal
                        .precoFinalTodos
                ) > 1;

            const obterPrecoPdf = item => {

                const dadosItem =
                    dadosOverFinalPorItem[
                        `${item._ambienteId}::${item.id}`
                    ];

                if (
                    temPrecoFinalPdf &&
                    dadosItem &&
                    numberValue(
                        dadosItem.precoFinalTodos
                    ) > 0
                ) {
                    return numberValue(
                        dadosItem.precoFinalTodos
                    );
                }

                return numberValue(
                    item.calculadoValorComRtArredondado
                );

            };

            const valorTotalPdf =
                overFinalAplicado &&
                numberValue(
                    valorFinalDesejadoEfetivo
                ) > 0
                    ? numberValue(
                        valorFinalDesejadoEfetivo
                    )
                    : numberValue(
                        totaisColunas
                            .valorComRtArredondado
                    );

            const sanitizarNomeArquivo = value => {
    const nome = String(value || "").trim();

    return (
        nome
            .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
            .replace(/[. ]+$/g, "")
        || "ORÇAMENTO"
    );
};

            let y = 32;

            const desenharMarca = () => {

                if (marcaDataUrl) {

                    doc.addImage(
                        marcaDataUrl,
                        "PNG",
                        margem,
                        22,
                        255,
                        44
                    );

                } else {

                    doc.setTextColor(
                        corMarrom
                    );

                    doc.setFont(
                        "helvetica",
                        "bold"
                    );

                    doc.setFontSize(20);

                    doc.text(
                        "ALME MARCENARIA",
                        margem,
                        52
                    );

                }

                doc.setTextColor(
                    corCinza
                );

                doc.setFont(
                    "helvetica",
                    "normal"
                );

                doc.setFontSize(8);

                doc.text(
                    "ORÇAMENTO",
                    pageWidth - margem,
                    38,
                    {
                        align: "right"
                    }
                );

                doc.setTextColor(
                    corTexto
                );

                doc.setFont(
                    "helvetica",
                    "bold"
                );

                doc.setFontSize(7);

                doc.text(
                    orcamento.nome ||
                        "Orçamento",
                    pageWidth - margem,
                    54,
                    {
                        align: "right"
                    }
                );

                y = 92;

            };

            const desenharRodape = () => {

                const paginaAtual =
                    doc.internal.getCurrentPageInfo()
                        .pageNumber;

                doc.setDrawColor(
                    corBorda
                );

                doc.setLineWidth(0.5);

                doc.line(
                    margem,
                    pageHeight - 28,
                    pageWidth - margem,
                    pageHeight - 28
                );

                doc.setTextColor(
                    corCinza
                );

                doc.setFont(
                    "helvetica",
                    "normal"
                );

                doc.setFontSize(7);

                doc.text(
                    "ALME Marcenaria",
                    margem,
                    pageHeight - 15
                );

                doc.text(
                    `Página ${paginaAtual}`,
                    pageWidth - margem,
                    pageHeight - 15,
                    {
                        align: "right"
                    }
                );

            };

            const garantirEspaco = alturaNecessaria => {

                if (
                    y + alturaNecessaria >
                    pageHeight - 44
                ) {

                    desenharRodape();

                    doc.addPage();

                    desenharMarca();

                    y = 82;

                }

            };

            const desenharCabecalhoTabela = () => {

                const altura = 24;

                const larguraItem =
                    300;

                const larguraValor =
                    larguraUtil -
                    larguraItem;

                const tituloValor =
                    temPrecoFinalPdf
                        ? "Preço final de item"
                        : "Valor final de item";

                const colunas = [
                    {
                        titulo: "Item / Medidas / MDF",
                        x: margem,
                        largura: larguraItem
                    },
                    {
                        titulo: tituloValor,
                        x:
                            margem +
                            larguraItem,
                        largura: larguraValor
                    }
                ];

                doc.setFillColor(
                    corMarrom
                );

                doc.rect(
                    margem,
                    y,
                    larguraUtil,
                    altura,
                    "F"
                );

                doc.setTextColor(
                    255,
                    255,
                    255
                );

                doc.setFont(
                    "helvetica",
                    "bold"
                );

                doc.setFontSize(7);

                colunas.forEach(
                    coluna => {

                        const linhas =
                            doc.splitTextToSize(
                                coluna.titulo,
                                coluna.largura - 8
                            );

                        doc.text(
                            linhas,
                            coluna.x + 4,
                            y + 9
                        );

                    }
                );

                doc.setDrawColor(
                    corMarrom
                );

                doc.setLineWidth(0.6);

                doc.rect(
                    margem,
                    y,
                    larguraUtil,
                    altura
                );

                y += altura;

                return {
                    larguraItem,
                    larguraValor,
                    temPrecoFinalPdf
                };

            };

            const desenharLinhaTabela = (
                item,
                colunas,
                linhaIndex
            ) => {

                const itemNome =
                    item.nome_item ||
    item.base_item_nome ||
                    "-";

                const dimensoes =
                    formatarDimensoesPdf(
                        item
                    );

                    const quantidadeFormatada =
    new Intl.NumberFormat(
        "pt-BR",
        {
            maximumFractionDigits: 2
        }
    ).format(
        Math.max(
            0,
            numberValue(item.quantidade ?? 1)
        )
    );

const textoQuantidade =
    `Quantidade: ${quantidadeFormatada}`;
                const corMdf =
                    item.mdf_nome ||
                    "-";

                const valorRt =
                    numberValue(
                        item.calculadoValorComRtArredondado
                    );

                const precoFinal =
                    obterPrecoPdf(item);

                const valorFinanceiroPdf =
                    colunas.temPrecoFinalPdf
                        ? precoFinal
                        : valorRt;

                const larguraTextoItem =
                    colunas.larguraItem - 10;

                const linhasItem =
                    doc.splitTextToSize(
                        String(itemNome),
                        larguraTextoItem
                    );
const linhasQuantidade =
    doc.splitTextToSize(
        String(textoQuantidade),
        larguraTextoItem
    );

                const linhasDimensoes =
                    doc.splitTextToSize(
                        String(dimensoes),
                        larguraTextoItem
                    );

                const linhasCorMdf =
                    doc.splitTextToSize(
                        String(corMdf),
                        larguraTextoItem
                    );

                const alturaLinhaTexto = 8;
                const espacoParagrafo = 4;
                const espacamentoSuperior = 9;
                const espacamentoInferior = 9;

                const alturaTexto =
    (
        linhasItem.length *
        alturaLinhaTexto
    ) +
    espacoParagrafo +
    (
        linhasQuantidade.length *
        alturaLinhaTexto
    ) +
    espacoParagrafo +
    (
        linhasDimensoes.length *
        alturaLinhaTexto
    ) +
    espacoParagrafo +
    (
        linhasCorMdf.length *
        alturaLinhaTexto
    );

                const alturaLinha = Math.max(
                    50,
                    espacamentoSuperior +
                    alturaTexto +
                    espacamentoInferior
                );

                if (
                    y + alturaLinha >
                    pageHeight - 44
                ) {

                    desenharRodape();

                    doc.addPage();

                    desenharMarca();

                    y = 82;

                    desenharCabecalhoTabela();

                }

                const larguraTotal =
                    colunas.larguraItem +
                    colunas.larguraValor;

                doc.setFillColor(
                    linhaIndex % 2 === 0
                        ? 255
                        : 250,
                    linhaIndex % 2 === 0
                        ? 255
                        : 247,
                    linhaIndex % 2 === 0
                        ? 255
                        : 242
                );

                doc.rect(
                    margem,
                    y,
                    larguraTotal,
                    alturaLinha,
                    "F"
                );

                doc.setDrawColor(
                    corBorda
                );

                doc.setLineWidth(0.45);

                doc.rect(
                    margem,
                    y,
                    larguraTotal,
                    alturaLinha
                );

                const xValor =
                    margem +
                    colunas.larguraItem;

                doc.line(
                    xValor,
                    y,
                    xValor,
                    y + alturaLinha
                );

                let linhaAtual =
                    y +
                    espacamentoSuperior;

                doc.setTextColor(
                    corTexto
                );

                doc.setFont(
                    "helvetica",
                    "bold"
                );

                doc.setFontSize(7.5);

                doc.text(
                    linhasItem,
                    margem + 4,
                    linhaAtual
                );

                linhaAtual +=
                    (
                        linhasItem.length *
                        alturaLinhaTexto
                    ) +
                    espacoParagrafo;

// QUANTIDADE DO ITEM
doc.setFont(
    "helvetica",
    "normal"
);

doc.setFontSize(7);

doc.setTextColor(
    corCinza
);

doc.text(
    linhasQuantidade,
    margem + 4,
    linhaAtual
);

linhaAtual +=
    (
        linhasQuantidade.length *
        alturaLinhaTexto
    ) +
    espacoParagrafo;

                doc.setFont(
                    "helvetica",
                    "normal"
                );

                doc.setFontSize(7);

                doc.setTextColor(
                    corTexto
                );

                doc.text(
                    linhasDimensoes,
                    margem + 4,
                    linhaAtual
                );

                linhaAtual +=
                    (
                        linhasDimensoes.length *
                        alturaLinhaTexto
                    ) +
                    espacoParagrafo;

                doc.setTextColor(
                    corCinza
                );

                doc.text(
                    linhasCorMdf,
                    margem + 4,
                    linhaAtual
                );

                doc.setTextColor(
                    corMarromEscuro
                );

                doc.setFont(
                    "helvetica",
                    "bold"
                );

                doc.setFontSize(9);

                doc.text(
                    money(valorFinanceiroPdf),
                    margem +
                        larguraTotal -
                        6,
                    y +
                        (alturaLinha / 2) +
                        3,
                    {
                        align: "right"
                    }
                );

                y += alturaLinha;

            };

           // Primeira página: capa
doc.addImage(
    capaDataUrl,
    "PNG",
    0,
    0,
    pageWidth,
    pageHeight
);

// O conteúdo do orçamento começa na segunda página
doc.addPage();

desenharMarca();

doc.setTextColor(
    corTexto
);

            doc.setFont(
                "helvetica",
                "normal"
            );

            doc.setFontSize(5.5);

          doc.text(
    `Cliente: ${orcamento.cliente || "-"}`,
    margem,
    y
);

doc.text(
    `Vendedor: ${nomeUsuarioResponsavel(orcamento.vendedor_responsavel_id)}`,
    margem,
    y + 10
);

y += 22;

            if (
                Number(versaoAtual) > 0
            ) {

                doc.setTextColor(
                    corCinza
                );

                doc.setFontSize(7.5);

                

                if (
                    overFinalAplicado &&
                    numberValue(
                        valorFinalDesejadoEfetivo
                    ) > 0
                ) {

                

                }

                y += 20;

            }

            ambientesCalculados.forEach(
                (ambiente, ambienteIndex) => {

                    const itensDoAmbiente =
                        ambiente.itens.filter(
                            item =>
                                item.base_item_id
                        );

                    garantirEspaco(
                        70
                    );

                    doc.setFillColor(
                        corBege
                    );

                    doc.roundedRect(
                        margem,
                        y,
                        larguraUtil,
                        28,
                        5,
                        5,
                        "F"
                    );

                    doc.setTextColor(
                        corMarrom
                    );

                    doc.setFont(
                        "helvetica",
                        "bold"
                    );

                    doc.setFontSize(10);

                   // NOME DO AMBIENTE
doc.text(
    `${ambienteIndex + 1}. ${ambiente.nome || "Ambiente"}`,
    margem + 10,
    y + 18
);

// VALOR TOTAL DO AMBIENTE
const valorTotalAmbientePdf =
    itensDoAmbiente.reduce(
        (total, item) => {

            const itemPdf = {
                ...item,
                _ambienteId: ambiente.id
            };

            return total + obterPrecoPdf(itemPdf);

        },
        0
    );

const textoValorAmbiente =
    `Valor total do ambiente: ${money(valorTotalAmbientePdf)}`;

doc.setFont(
    "helvetica",
    "bold"
);

doc.setFontSize(9);

doc.text(
    textoValorAmbiente,
    pageWidth - margem - 10,
    y + 18,
    {
        align: "right"
    }
);

y += 36;

                    if (
                        itensDoAmbiente.length === 0
                    ) {

                        doc.setTextColor(
                            corCinza
                        );

                        doc.setFont(
                            "helvetica",
                            "normal"
                        );

                        doc.setFontSize(8);

                        doc.text(
                            "Nenhum item preenchido neste ambiente.",
                            margem + 4,
                            y + 6
                        );

                        y += 24;

                        return;

                    }

                    const colunas =
                        desenharCabecalhoTabela();

                    itensDoAmbiente.forEach(
                        (item, itemIndex) => {

                            const itemPdf = {
                                ...item,
                                _ambienteId:
                                    ambiente.id
                            };

                            desenharLinhaTabela(
                                itemPdf,
                                colunas,
                                itemIndex
                            );

                        }
                    );

                    y += 16;

                }
            );

            const alturaCardFinal = 70;

            garantirEspaco(
                alturaCardFinal + 12
            );

            doc.setFillColor(
                corBege
            );

            doc.setDrawColor(
                corDourado
            );

            doc.setLineWidth(0.9);

            doc.roundedRect(
                margem,
                y,
                larguraUtil,
                alturaCardFinal,
                7,
                7,
                "FD"
            );

            doc.setTextColor(
                corMarrom
            );

            doc.setFont(
                "helvetica",
                "bold"
            );

            doc.setFontSize(9);

            doc.text(
                "VALOR FINAL OBTIDO",
                margem + 14,
                y + 25
            );

            doc.setFontSize(18);

            doc.text(
                money(valorTotalPdf),
                pageWidth - margem - 14,
                y + 31,
                {
                    align: "right"
                }
            );

            doc.setTextColor(
                corCinza
            );

            doc.setFont(
                "helvetica",
                "normal"
            );

            doc.setFontSize(7.5);

            doc.text(
                overFinalAplicado &&
                    numberValue(
                        valorFinalDesejadoEfetivo
                    ) > 0
                    ? "Valor final alcançado após análise do orçamento."
                    : "Valor final alcançado após análise do orçamento.",
                margem + 14,
                y + 48
            );

            y += alturaCardFinal + 16;

            if (
                orcamento.observacoes
            ) {

                garantirEspaco(
                    60
                );

                doc.setTextColor(
                    corMarrom
                );

                doc.setFont(
                    "helvetica",
                    "bold"
                );

                doc.setFontSize(8);

                doc.text(
                    "Observações",
                    margem,
                    y
                );

                y += 12;

                doc.setFont(
                    "helvetica",
                    "normal"
                );

                doc.setTextColor(
                    corTexto
                );

                const observacoes =
                    doc.splitTextToSize(
                        String(
                            orcamento.observacoes
                        ),
                        larguraUtil
                    );

                observacoes.forEach(
                    linha => {

                        garantirEspaco(10);

                        doc.text(
                            linha,
                            margem,
                            y
                        );

                        y += 10;

                    }
                );

            }

            const totalPaginas =
                doc.getNumberOfPages();

            for (
                let pagina = 1;
                pagina <= totalPaginas;
                pagina++
            ) {

                doc.setPage(
                    pagina
                );

                if (pagina > 1) {
    desenharRodape();
}}

            const nomeArquivo =
    `${sanitizarNomeArquivo(orcamento.nome)}.pdf`;

doc.save(
    nomeArquivo
);

        } catch (error) {

            console.error(
                "Erro ao gerar PDF do orçamento:",
                error
            );

            mostrarAviso(error?.message || "Não foi possível gerar o PDF do orçamento.");

        }

    };

    /*
    =================================================
    SALVAR ORÇAMENTO / VERSÃO
    =================================================
    */

      const salvarOrcamento = async ({
        criarNovaVersao = false,
        silencioso = false
    } = {}) => {

        if (!orcamento.nome.trim()) {
            mostrarAviso("Informe o nome do orçamento.");
            return false;
        }

        const allItems = ambientesCalculados.flatMap(
            ambiente => ambiente.itens
        );

        if (!allItems.length) {
            mostrarAviso("Adicione pelo menos um item ao orçamento.");
            return false;
        }

        const itemSemBase = allItems.find(
            item => !item.base_item_id
        );

        if (itemSemBase) {
            mostrarAviso("Todos os itens precisam ter um item da base selecionado.");
            return false;
        }

        const itemSemMdf = allItems.find(
            item => !item.mdf_id
        );

        if (itemSemMdf) {
            mostrarAviso("Todos os itens precisam ter um MDF selecionado.");
            return false;
        }

        try {

                        const { cidade: cidadeLimpa, bairro: bairroLimpo } = await garantirCidadeEBairroNoBanco(orcamento.cidade, orcamento.bairro);


            setSalvando(true);
            setErroBase("");

            const userResult = await supabase.auth.getUser();
            const userId = userResult.data?.user?.id || null;


            /*
=====================================================
IDENTIFICAR ORÇAMENTO ATUAL
=====================================================

Para orçamento existente, a URL também é uma fonte
confiável do ID.

Isso evita que uma perda momentânea do estado React
faça o sistema criar outro orçamento.
=====================================================
*/

const quoteIdDaUrl =
    String(urlOrcamentoId || "").trim();

const quoteIdDoEstado =
    String(orcamentoId || "").trim();

let quoteId =
    quoteIdDoEstado ||
    quoteIdDaUrl;

const eraNovoOrcamento =
    !quoteId &&
    searchParams.get("novo") === "1";

            if (!quoteId) {

                const code =
                    `ORC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

                const { data: createdQuote, error: quoteError } =
                    await supabase
                        .from("orcamentos")
                       .insert({
    codigo: code,

    nome:
        orcamento.nome.trim(),

    cliente:
        orcamento.cliente || null,

 

    vendedor_responsavel_id:
        orcamento.vendedor_responsavel_id || null,

    arquiteto_empresa:
        orcamento.arquiteto_empresa || null,

                cidade: cidadeLimpa || null,
        bairro: bairroLimpo || null,


        perfil_cliente:
    orcamento.perfil_cliente || null,

referencia:
    orcamento.referencia || null,

caminho_cliente:
    orcamento.caminho_cliente || null,

temperatura:
    orcamento.temperatura || null,

data_vencimento:
    orcamento.data_vencimento
        ? new Date(
            `${orcamento.data_vencimento}T23:59:59`
        ).toISOString()
        : null,

    observacoes:
        orcamento.observacoes || null,


    status:
        statusValue(orcamento.status),

    arquiteto_manual:
        Boolean(arquitetoManual),

    versao_atual:
        1,

    created_by:
        userId
})
                        .select("*")
                        .single();

                if (quoteError) throw quoteError;

                quoteId = createdQuote.id;
                setOrcamentoId(createdQuote.id);

            } else {

                const { error: quoteUpdateError } =
                    await supabase
                        .from("orcamentos")
                        .update({
                        

    nome:
        orcamento.nome.trim(),

    cliente:
        orcamento.cliente || null,



    vendedor_responsavel_id:
        orcamento.vendedor_responsavel_id || null,

    arquiteto_empresa:
        orcamento.arquiteto_empresa || null,

        perfil_cliente:
    orcamento.perfil_cliente || null,

referencia:
    orcamento.referencia || null,

caminho_cliente:
    orcamento.caminho_cliente || null,

temperatura:
    orcamento.temperatura || null,

    cidade: orcamento.cidade || null,
bairro: orcamento.bairro || null,

data_vencimento:
    orcamento.data_vencimento
        ? new Date(
            `${orcamento.data_vencimento}T23:59:59`
        ).toISOString()
        : null,

    observacoes:
        orcamento.observacoes || null,

    status:
        statusValue(orcamento.status),

    arquiteto_manual:
        Boolean(arquitetoManual)

})
                        .eq("id", quoteId);

               if (quoteUpdateError) throw quoteUpdateError;
            }

            // O status só avança depois que a gravação
            // do orçamento no banco foi confirmada.
            setStatusSalvo(
                statusValue(orcamento.status)
            );

            const { data: versions, error: versionsError } =
                await supabase
                    .from("orcamento_versoes")
                    .select("id, versao")
                    .eq("orcamento_id", quoteId)
                    .order("versao", { ascending: false });

            if (versionsError) throw versionsError;

            const versoesExistentes =
    versions || [];


/*
=====================================================
IDENTIFICAR A VERSÃO ATUAL
=====================================================
*/

const versaoIdAtual =
    String(
        versaoId ||
        urlVersaoId ||
        ""
    ).trim();

const versaoSelecionada =
    versoesExistentes.find(
        version =>
            String(version.id) ===
            versaoIdAtual
    ) ||
    (
        !criarNovaVersao &&
        !eraNovoOrcamento
            ? versoesExistentes[0] || null
            : null
    );


/*
=====================================================
DECIDIR SE É NOVA VERSÃO
=====================================================
*/

const deveCriarNovaVersao =
    eraNovoOrcamento ||
    criarNovaVersao;

            let versaoNumero;
            let versaoIdParaSalvar = "";

            if (deveCriarNovaVersao) {
                versaoNumero = versoesExistentes.length
                    ? Math.max(
                        ...versoesExistentes.map(
                            version => Number(version.versao) || 0
                        )
                    ) + 1
                    : 1;
            } else {
                versaoNumero = Number(
                    versaoSelecionada.versao
                ) || 1;

                versaoIdParaSalvar = versaoSelecionada.id;
            }

            const valorMinimoTotal = ambientesCalculados.reduce(
                (total, ambiente) =>
                    total + ambiente.itens.reduce(
                        (subtotal, item) =>
                            subtotal + numberValue(
                                item.calculadoValorMinimoPropostaAlme
                            ),
                        0
                    ),
                0
            );

            const valorMemorialTotal = ambientesCalculados.reduce(
                (total, ambiente) =>
                    total + ambiente.itens.reduce(
                        (subtotal, item) =>
                            subtotal + numberValue(
                                item.calculadoValorMemorialDescritivo
                            ),
                        0
                    ),
                0
            );

            const valorRtTotal = ambientesCalculados.reduce(
                (total, ambiente) =>
                    total + ambiente.itens.reduce(
                        (subtotal, item) =>
                            subtotal + numberValue(
                                item.calculadoRt
                            ),
                        0
                    ),
                0
            );

            const precoFinalTotal = ambientesCalculados.reduce(
                (total, ambiente) =>
                    total + ambiente.itens.reduce(
                        (subtotal, item) =>
                            subtotal + numberValue(
                                item.calculadoValorComRtArredondado
                            ),
                        0
                    ),
                0
            );

            const precoFinalTodosTotal =
    overFinalAplicado &&
    numberValue(totaisOverFinal.precoFinalTodos) > 0
        ? numberValue(totaisOverFinal.precoFinalTodos)
        : null;

            const overTotal = ambientesCalculados.reduce(
                (total, ambiente) =>
                    total + ambiente.itens.reduce(
                        (subtotal, item) =>
                            subtotal + numberValue(
                                item.calculadoOverAnalista
                            ),
                        0
                    ),
                0
            );

            const valorMinimoBaseTotal = ambientesCalculados.reduce(
                (total, ambiente) =>
                    total + ambiente.itens.reduce(
                        (subtotal, item) =>
                            subtotal + numberValue(
                                item.calculadoValorUnitario
                            ),
                        0
                    ),
                0
            );

            const dadosVersao = {
                orcamento_id: quoteId,
                versao: versaoNumero,
                multiplicador:  Number(multiplicador),
                multiplicador_auto: Number(multiplicador),
                multiplicador_manual: false,
                valor_minimo_total_base:
                    valorMinimoBaseTotal,
                valor_minimo_total:
                    valorMinimoTotal,
                valor_memorial_total:
                    valorMemorialTotal,
                valor_rt_total:
                    valorRtTotal,
                preco_final_total:
                    precoFinalTotal,
                    preco_final_todos_total:
    precoFinalTodosTotal,
                over_total:
                    overTotal,
                valor_final_desejado:
                    overFinalAplicado
                        ? numberValue(valorFinalDesejadoEfetivo)
                        : valorFinalDesejado === ""
                            ? null
                            : numberValue(valorFinalDesejado),
                valor_final_desejado_base:
                    valorFinalDesejado === ""
                        ? null
                        : numberValue(valorFinalDesejado),
                over_final_aplicado:
                    Boolean(overFinalAplicado),
                created_by: userId
            };

            let savedVersion;

            if (deveCriarNovaVersao) {

                const { data: createdVersion, error: versionError } =
                    await supabase
                        .from("orcamento_versoes")
                        .insert(dadosVersao)
                        .select("*")
                        .single();

                if (versionError) throw versionError;

                savedVersion = createdVersion;

            } else {

                const { data: existingItemRows, error: existingItemsError } =
                    await supabase
                        .from("orcamento_itens")
                        .select("id")
                        .eq("versao_id", versaoIdParaSalvar);

                if (existingItemsError) throw existingItemsError;

                const existingItemIds =
                    (existingItemRows || []).map(item => item.id);

                if (existingItemIds.length) {
                    const { error: deleteComplementosError } =
                        await supabase
                            .from("orcamento_item_complementos")
                            .delete()
                            .in("item_id", existingItemIds);

                    if (deleteComplementosError) {
                        throw deleteComplementosError;
                    }
                }

                const { error: deleteItemsError } =
                    await supabase
                        .from("orcamento_itens")
                        .delete()
                        .eq("versao_id", versaoIdParaSalvar);

                if (deleteItemsError) throw deleteItemsError;

                const { error: deleteEnvironmentsError } =
                    await supabase
                        .from("orcamento_versao_ambientes")
                        .delete()
                        .eq("versao_id", versaoIdParaSalvar);

                if (deleteEnvironmentsError) {
                    throw deleteEnvironmentsError;
                }

                const { data: updatedVersion, error: versionError } =
                    await supabase
                        .from("orcamento_versoes")
                        .update({
                            multiplicador:
                                dadosVersao.multiplicador,
                            multiplicador_auto:
                                dadosVersao.multiplicador_auto,
                            multiplicador_manual:
                                dadosVersao.multiplicador_manual,
                            valor_minimo_total_base:
                                dadosVersao.valor_minimo_total_base,
                            valor_minimo_total:
                                dadosVersao.valor_minimo_total,
                            valor_memorial_total:
                                dadosVersao.valor_memorial_total,
                            valor_rt_total:
                                dadosVersao.valor_rt_total,
                            preco_final_total:
                                dadosVersao.preco_final_total,
                                preco_final_todos_total:
    dadosVersao.preco_final_todos_total,
                            over_total:
                                dadosVersao.over_total,
                            valor_final_desejado:
                                dadosVersao.valor_final_desejado,
                            valor_final_desejado_base:
                                dadosVersao.valor_final_desejado_base,
                            over_final_aplicado:
                                dadosVersao.over_final_aplicado
                        })
                        .eq("id", versaoIdParaSalvar)
                        .select("*")
                        .single();

                if (versionError) throw versionError;

                savedVersion = updatedVersion;
            }

                        // =====================================================
            // INSERÇÃO EM LOTE (BATCH) DE AMBIENTES, ITENS E COMPLEMENTOS
            // =====================================================
            if (ambientesCalculados.length > 0) {
                const payloadAmbientes = ambientesCalculados.map((ambiente, ambienteIndex) => ({
                    versao_id: savedVersion.id,
                    nome: ambiente.nome?.trim() || `Ambiente ${ambienteIndex + 1}`,
                    ordem: ambienteIndex
                }));

                const { data: savedEnvironments, error: environmentError } =
                    await supabase
                        .from("orcamento_versao_ambientes")
                        .insert(payloadAmbientes)
                        .select("id, ordem")
                        .order("ordem", { ascending: true });

                if (environmentError) throw environmentError;

                const mapaAmbientePorOrdem = new Map(
                    (savedEnvironments || []).map(env => [Number(env.ordem), env.id])
                );

                const payloadItens = [];
                const metadadosItensParaComplementos = [];

                ambientesCalculados.forEach((ambiente, ambienteIndex) => {
                    const ambienteSalvoId =
                        mapaAmbientePorOrdem.get(ambienteIndex) ||
                        savedEnvironments?.[ambienteIndex]?.id;

                    ambiente.itens.forEach((item, itemIndex) => {
                        payloadItens.push({
                            versao_id: savedVersion.id,
                            ambiente_id: ambienteSalvoId,
                            ordem: itemIndex,
                            quantidade: Math.max(0.001, numberValue(item.quantidade)),
                            nome_item: item.nome_item || "",
                            base_item_id: item.base_item_id || null,
                            base_item_nome: item.base_item_nome || null,
                            base_item_descricao: item.base_item_descricao || null,
                            padrao_medicao: item.padrao_medicao || null,
                            altura_cm: item.altura === "" || item.altura == null ? null : numberValue(item.altura) * 100,
                            largura_cm: item.largura === "" || item.largura == null ? null : numberValue(item.largura) * 100,
                            profundidade_cm: item.profundidade === "" || item.profundidade == null ? null : numberValue(item.profundidade) * 100,
                            comprimento_cm: item.comprimento === "" || item.comprimento == null ? null : numberValue(item.comprimento) * 100,
                            diametro_cm: item.diametro === "" || item.diametro == null ? null : numberValue(item.diametro) * 100,
                            mdf_id: item.mdf_id || null,
                            mdf_nome: item.mdf_nome || null,
                            mdf_cor: item.mdf_cor === "" ? null : numberValue(item.mdf_cor),
                            cor_complexidade_id: item.cor_complexidade_id || null,
                            cor_complexidade_cor: item.cor_complexidade_cor === "" ? null : numberValue(item.cor_complexidade_cor),
                            cor_complexidade_nivel: item.cor_complexidade_nivel === "" ? null : numberValue(item.cor_complexidade_nivel),
                            m2: numberValue(item.calculadoM2),
                            m2_total: numberValue(item.calculadoM2Total),
                            m2_total_manual:
                                item.m2_total_manual === null || item.m2_total_manual === undefined || item.m2_total_manual === ""
                                    ? null
                                    : numberValue(item.m2_total_manual),
                            valor_m2: numberValue(item.calculadoValorM2),
                            valor_final_m2: numberValue(item.calculadoValorFinalM2),
                            valor_unitario: numberValue(item.calculadoValorUnitario),
                            possui_complementos: Boolean(item.possui_complementos),
                            desconto_adicional: numberValue(item.calculadoDescontoAdicional),
                            qtd_led: Math.min(MAX_LED, Math.max(0, Math.round(numberValue(item.calculadoQuantidadeLed)))),
                            qtd_metalon: Math.min(MAX_METALON, Math.max(0, Math.round(numberValue(item.calculadoQuantidadeMetalon)))),
                            valor_com_desconto_adicional: numberValue(item.calculadoValorComDescontoAdicional),
                            valor_minimo_sem_multiplicador: numberValue(item.calculadoValorUnitario),
                            valor_minimo_proposta: numberValue(item.calculadoValorMinimoPropostaAlme),
                            valor_minimo_proposta_manual:
                                item.valor_minimo_proposta_manual === null || item.valor_minimo_proposta_manual === undefined || item.valor_minimo_proposta_manual === ""
                                    ? null
                                    : numberValue(item.valor_minimo_proposta_manual),
                            valor_memorial_descritivo: numberValue(item.calculadoValorMemorialDescritivo),
                            over_analista_percentual: numberValue(item.calculadoOverAnalistaPercentual),
                            valor_item_com_over_analista: numberValue(item.calculadoValorComOverAnalista),
                            over_analista: numberValue(item.calculadoOverAnalista),
                            percentual_rt: numberValue(item.calculadoRtArquitetoPercentual),
                            valor_mais_rt:
                                overFinalAplicado && !item.over_final_novo && item.over_final_valor_com_rt_base != null
                                    ? numberValue(item.over_final_valor_com_rt_base)
                                    : numberValue(item.calculadoValorComRt),
                            rt: numberValue(item.calculadoRt),
                            preco_final: numberValue(item.calculadoValorComRtArredondado),
                            rt_final_arquiteto: numberValue(item.calculadoValorComRtArredondado),
                            over_final_novo: Boolean(item.over_final_novo),
                            over_final_percentual_base: item.over_final_percentual_base == null ? null : numberValue(item.over_final_percentual_base),
                            over_final_preco_final_travado: item.over_final_preco_final_travado == null ? null : numberValue(item.over_final_preco_final_travado),
                            over_final_preco_contabilizado: numberValue(item.over_final_preco_contabilizado),
                            over_final_valor_com_rt_processado: item.over_final_valor_com_rt_processado || ""
                        });

                        metadadosItensParaComplementos.push({
                            complementos: Array.isArray(item.complementos) ? item.complementos : []
                        });
                    });
                });
                if (payloadItens.length > 0) {
                    const { data: savedItems, error: itemError } =
                        await supabase
                            .from("orcamento_itens")
                            .insert(payloadItens)
                            .select("id");

                    if (itemError) throw itemError;

                    const payloadComplementos = [];

                    (savedItems || []).forEach((savedItem, idx) => {
                        const complementos = metadadosItensParaComplementos[idx]?.complementos || [];
                        complementos.forEach((complemento, complementoIndex) => {
                            if (!complemento.item_id) return;
                            payloadComplementos.push({
                                item_id: savedItem.id,
                                ordem: complementoIndex + 1,
                                base_item_id: complemento.item_id || null,
                                item_nome: complemento.item_nome || null,
                                item_descricao: complemento.item_descricao || null,
                                padrao_medicao: complemento.padrao_medicao || null,
                                cor_complexidade_id: complemento.cor_complexidade_id || null,
                                cor_complexidade_cor: complemento.cor_complexidade_cor === "" ? null : numberValue(complemento.cor_complexidade_cor),
                                cor_complexidade_nivel: complemento.cor_complexidade_nivel === "" ? null : numberValue(complemento.cor_complexidade_nivel),
                                valor_m2: numberValue(complemento.valor_m2)
                            });
                        });
                    });

                    if (payloadComplementos.length > 0) {
                        const { error: complementoError } =
                            await supabase
                                .from("orcamento_item_complementos")
                                .insert(payloadComplementos);

                        if (complementoError) throw complementoError;
                    }
                }
            }


                         // =====================================================
            // SINCRONIZAR MEMORIAL (ADICIONAR, ATUALIZAR E REMOVER ITENS)
            // =====================================================
            const { data: ambientesAtuaisBanco } = await supabase
                .from("orcamento_versao_ambientes")
                .select("id, nome, ordem")
                .eq("versao_id", savedVersion.id)
                .order("ordem", { ascending: true });

            const { data: itensAtuaisBanco } = await supabase
                .from("orcamento_itens")
                .select("id, ambiente_id, nome_item, base_item_nome, quantidade, altura_cm, largura_cm, profundidade_cm, mdf_nome, valor_memorial_descritivo, ordem")
                .eq("versao_id", savedVersion.id)
                .order("ordem", { ascending: true });

            let idxAtualizar = 0;
            setAmbientes(prevAmb =>
                prevAmb.map(amb => ({
                    ...amb,
                    itens: amb.itens.map(it => {
                        const salvo = (itensAtuaisBanco || [])[idxAtualizar];
                        idxAtualizar += 1;
                        return salvo ? { ...it, original_item_id: salvo.id } : it;
                    })
                }))
            );

            const { data: memoriaisVinculados } = await supabase
                .from("memoriais")
                .select("id")
                .eq("orcamento_id", quoteId);

            if (Array.isArray(memoriaisVinculados) && memoriaisVinculados.length > 0 && Array.isArray(ambientesAtuaisBanco)) {
                const gerarAssinaturaItem = (nome, mdf, altCm, largCm, profCm) =>
                    [
                        normalizeText(nome || ""),
                        normalizeText(mdf || ""),
                        Math.round(Number(altCm || 0)),
                        Math.round(Number(largCm || 0)),
                        Math.round(Number(profCm || 0))
                    ].join("|");

                const mapaIdAntigoParaNovo = new Map();
                let cursorBanco = 0;

                ambientesCalculados.forEach(amb => {
                    amb.itens.forEach(itemLocal => {
                        const itemSalvo = (itensAtuaisBanco || [])[cursorBanco];
                        cursorBanco += 1;
                        if (itemSalvo) {
                            if (itemLocal.id) mapaIdAntigoParaNovo.set(String(itemLocal.id), String(itemSalvo.id));
                            if (itemLocal.original_item_id) mapaIdAntigoParaNovo.set(String(itemLocal.original_item_id), String(itemSalvo.id));
                        }
                    });
                });

                for (const mem of memoriaisVinculados) {
                    const { data: versoesMem } = await supabase
                        .from("memorial_versoes")
                        .select("*")
                        .eq("memorial_id", mem.id)
                        .order("numero", { ascending: false })
                        .limit(1);

                    const ultimaVersaoMem = versoesMem?.[0];
                    if (!ultimaVersaoMem || !Array.isArray(ultimaVersaoMem.itens)) continue;

                    const itensAntigosMem = ultimaVersaoMem.itens.flatMap(a => a.itens || []);
                    const antigosPorNovoId = new Map();
                    const poolAntigosPorAssinatura = new Map();

                    itensAntigosMem.forEach(itemMem => {
                        const novoId = mapaIdAntigoParaNovo.get(String(itemMem.item_orcamento_id || ""));
                        if (novoId && !antigosPorNovoId.has(novoId)) {
                            antigosPorNovoId.set(novoId, itemMem);
                        }
                        const ass = gerarAssinaturaItem(
                            itemMem.nome_item,
                            itemMem.cor_mdf,
                            itemMem.altura !== "" && itemMem.altura != null ? Number(itemMem.altura) * 100 : 0,
                            itemMem.largura !== "" && itemMem.largura != null ? Number(itemMem.largura) * 100 : 0,
                            itemMem.profundidade !== "" && itemMem.profundidade != null ? Number(itemMem.profundidade) * 100 : 0
                        );
                        if (!poolAntigosPorAssinatura.has(ass)) poolAntigosPorAssinatura.set(ass, []);
                        poolAntigosPorAssinatura.get(ass).push(itemMem);
                    });

                    const usadosMem = new Set();

                    const ambientesSincronizados = ambientesAtuaisBanco.map(ambBanco => {
                        const itensDoAmbiente = (itensAtuaisBanco || [])
                            .filter(i => String(i.ambiente_id) === String(ambBanco.id))
                            .map(itemBanco => {
                                let itemMemExistente = antigosPorNovoId.get(String(itemBanco.id));

                                if (!itemMemExistente || usadosMem.has(itemMemExistente)) {
                                    const assBanco = gerarAssinaturaItem(
                                        itemBanco.nome_item || itemBanco.base_item_nome,
                                        itemBanco.mdf_nome,
                                        itemBanco.altura_cm,
                                        itemBanco.largura_cm,
                                        itemBanco.profundidade_cm
                                    );
                                    const candidatos = poolAntigosPorAssinatura.get(assBanco) || [];
                                    itemMemExistente = candidatos.find(c => !usadosMem.has(c)) || null;
                                }

                                if (itemMemExistente) usadosMem.add(itemMemExistente);

                                return {
                                    id: itemMemExistente?.id || createId(),
                                    item_orcamento_id: itemBanco.id,
                                    quantidade: itemBanco.quantidade ?? 0,
                                    nome_item: itemBanco.nome_item || itemBanco.base_item_nome || "Item",
                                    altura: itemBanco.altura_cm == null ? "" : Number(itemBanco.altura_cm) / 100,
                                    largura: itemBanco.largura_cm == null ? "" : Number(itemBanco.largura_cm) / 100,
                                    profundidade: itemBanco.profundidade_cm == null ? "" : Number(itemBanco.profundidade_cm) / 100,
                                    cor_mdf: itemBanco.mdf_nome || "",
                                    valor_memorial: itemBanco.valor_memorial_descritivo ?? 0,
                                    descricao_comercial: itemMemExistente?.descricao_comercial || "",
                                    descricao_coordenador: itemMemExistente?.descricao_coordenador || "",
                                    fotos_comercial: itemMemExistente?.fotos_comercial || [],
                                    fotos_coordenador: itemMemExistente?.fotos_coordenador || []
                                };
                            });

                        return {
                            id: ambBanco.id,
                            nome: ambBanco.nome || "Ambiente",
                            itens: itensDoAmbiente
                        };
                    });

                    await supabase
                        .from("memorial_versoes")
                        .update({
                            itens: ambientesSincronizados,
                            updated_at: new Date().toISOString()
                        })
                        .eq("id", ultimaVersaoMem.id);
                }
            }



            if (deveCriarNovaVersao) {
                const { error: quoteVersionError } =
                    await supabase
                        .from("orcamentos")
                        .update({
                            versao_atual: versaoNumero
                        })
                        .eq("id", quoteId);

                if (quoteVersionError) throw quoteVersionError;
            }

            setVersaoId(savedVersion.id);
            setVersaoAtual(versaoNumero);

            try {
                sessionStorage.setItem(
                    getSessionStateKey(
                        quoteId,
                        savedVersion.id
                    ),
                    JSON.stringify({
                        orcamentoId: quoteId,
                        versaoId: savedVersion.id,
                        versaoAtual: versaoNumero,
                        orcamento: {
                            ...orcamento,
                            arquiteto_empresa:
                                orcamento.arquiteto_empresa || ""
                        },
                        ambientes,
                        multiplicador,
                        valorFinalDesejado,
                        valorFinalDesejado2: valorFinalDesejadoEfetivo,
                        overFinalSeparadoV2: true,
                        overFinalAplicado,
                        arquitetoManual,
                        atualizadoEm: Date.now()
                    })
                );
            } catch (error) {
                console.error(
                    "Erro ao consolidar estado salvo da sessão:",
                    error
                );
            }

            setVersoesOrcamento(
                atual => {
                    const semAtual =
                        (atual || []).filter(
                            version =>
                                version.id !==
                                savedVersion.id
                        );

                    return [
                        savedVersion,
                        ...semAtual
                    ].sort(
                        (a, b) =>
                            Number(b.versao) -
                            Number(a.versao)
                    );
                }
            );

            localStorage.removeItem(DRAFT_STORAGE_KEY);

            /*
            O estado da sessão da versão salva permanece
            armazenado na chave própria da cotação/versão.
            Isso permite voltar para a tela sem reconstruí-la
            do zero e sem perder alterações locais.
            */
            sessionStorage.removeItem(
                SESSION_STATE_KEY
            );

            sessionStorage.removeItem(
                SESSION_SCROLL_KEY
            );

            if (
                String(urlOrcamentoId || "") !==
                    String(quoteId || "") ||
                String(urlVersaoId || "") !==
                    String(savedVersion.id || "")
            ) {
                setSearchParams({
                    orcamento: quoteId,
                    versao: savedVersion.id
                });
            }

                                    if (!silencioso) {
                const mensagem = deveCriarNovaVersao
                    ? `Nova versão V${versaoNumero} criada com sucesso.`
                    : `Versão V${versaoNumero} atualizada com sucesso.`;

                mostrarAviso(mensagem, "sucesso");
            }

            return quoteId;


        } catch (error) {

            console.error("Erro ao salvar orçamento:", error);

            setErroBase(
                error.message ||
                "Não foi possível salvar o orçamento."
            );

            mostrarAviso(error.message || "Não foi possível salvar o orçamento.");

            return false;

        } finally {
            setSalvando(false);
        }
    };



    /*
    =================================================
    EXCLUIR VERSÃO
    =================================================
    */

    const excluirVersao = async () => {

        if (!orcamentoId || !versaoId) return;

        if (versoesOrcamento.length <= 1) {
            mostrarAviso("Este orçamento possui apenas uma versão. Para removê-la, exclua o orçamento inteiro pela lista.");
            return;
        }

        const versaoSelecionada = versoesOrcamento.find(
            version => version.id === versaoId
        );

        if (!versaoSelecionada) return;

        const confirmado = window.confirm(
            `Excluir a versão V${versaoSelecionada.versao}?\n\nTodos os ambientes, itens e complementos desta versão serão removidos.\n\nEsta ação não pode ser desfeita.`
        );

        if (!confirmado) return;

        try {
            setSalvando(true);
            setErroBase("");

            const { data: itemRows, error: itemRowsError } =
                await supabase
                    .from("orcamento_itens")
                    .select("id")
                    .eq("versao_id", versaoId);

            if (itemRowsError) throw itemRowsError;

            const itemIds =
                (itemRows || []).map(item => item.id);

            if (itemIds.length) {
                const { error: complementosError } =
                    await supabase
                        .from("orcamento_item_complementos")
                        .delete()
                        .in("item_id", itemIds);

                if (complementosError) throw complementosError;
            }

            const { error: itensError } =
                await supabase
                    .from("orcamento_itens")
                    .delete()
                    .eq("versao_id", versaoId);

            if (itensError) throw itensError;

            const { error: ambientesError } =
                await supabase
                    .from("orcamento_versao_ambientes")
                    .delete()
                    .eq("versao_id", versaoId);

            if (ambientesError) throw ambientesError;

            const { error: versaoError } =
                await supabase
                    .from("orcamento_versoes")
                    .delete()
                    .eq("id", versaoId);

            if (versaoError) throw versaoError;

            const { data: remainingVersions, error: remainingError } =
                await supabase
                    .from("orcamento_versoes")
                    .select("id, versao")
                    .eq("orcamento_id", orcamentoId)
                    .order("versao", { ascending: false });

            if (remainingError) throw remainingError;

            const remaining = remainingVersions || [];

            if (!remaining.length) {
                throw new Error(
                    "O orçamento ficou sem versões. Exclua o orçamento inteiro pela lista."
                );
            }

            const { data: quoteData, error: quoteDataError } =
                await supabase
                    .from("orcamentos")
                    .select("versao_atual")
                    .eq("id", orcamentoId)
                    .single();

            if (quoteDataError) throw quoteDataError;

            const versaoExcluidaEraAtual =
                Number(quoteData.versao_atual) ===
                Number(versaoSelecionada.versao);

            const proximaVersaoAtual = versaoExcluidaEraAtual
                ? Number(remaining[0].versao)
                : Number(quoteData.versao_atual);

            if (versaoExcluidaEraAtual) {
                const { error: updateQuoteError } =
                    await supabase
                        .from("orcamentos")
                        .update({
                            versao_atual: proximaVersaoAtual
                        })
                        .eq("id", orcamentoId);

                if (updateQuoteError) throw updateQuoteError;
            }

            const versaoDestino =
                remaining.find(
                    version =>
                        Number(version.versao) ===
                        proximaVersaoAtual
                ) || remaining[0];

            setVersoesOrcamento(remaining);
            setVersaoId(versaoDestino.id);
            setVersaoAtual(Number(versaoDestino.versao) || 1);

            setSearchParams({
                orcamento: orcamentoId,
                versao: versaoDestino.id
            });

            mostrarAviso(`Versão V${versaoSelecionada.versao} excluída com sucesso.`, "sucesso");

        } catch (error) {

            console.error("Erro ao excluir versão:", error);

            setErroBase(
                error.message ||
                "Não foi possível excluir a versão."
            );

            mostrarAviso(error.message || "Não foi possível excluir a versão.");

        } finally {
            setSalvando(false);
        }
    };

const orcamentosFiltrados = listaOrcamentos.filter(item => {

    const pesquisa = normalizeText(pesquisaCliente);

    const cliente =
        normalizeText(item.cliente || "");

    const nomeOrcamento =
        normalizeText(item.nome || "");

    const nomeVendedor =
        normalizeText(
            item.vendedor_responsavel_nome || ""
        );

    const correspondeTemperatura =
        !filtroTemperatura ||
        normalizeText(item.temperatura) === normalizeText(filtroTemperatura);

    const vencido = estaVencido(item.data_vencimento, item.status);

    const correspondeVencimento =
        !filtroVencimento ||
        (filtroVencimento === "vencidos" && vencido) ||
        (filtroVencimento === "no_prazo" && !vencido);

    return correspondeTemperatura && correspondeVencimento && (
        cliente.includes(pesquisa) ||
        nomeOrcamento.includes(pesquisa) ||
        nomeVendedor.includes(pesquisa)
    );

});




const colunasKanban = fasesCompletas;


const orcamentosPorStatus = colunasKanban.reduce(
    (grupos, coluna) => {
        grupos[coluna.status] = orcamentosFiltrados.filter(
            item =>
                String(item.status || "").trim().toLowerCase() ===
                coluna.status
        );

        return grupos;
    },
    {}
);


    /*
    =================================================
    RENDER
    =================================================
    */

        const renderModalFase = () => {
        if (!modalFase) return null;

        return (
            <div className="orcamento-modal-overlay">
                <div className="orcamento-modal" style={{ maxWidth: "640px", width: "95%", maxHeight: "90vh", overflowY: "auto" }}>
                    <div className="orcamento-modal-header">
                        <h3>Fase: {statusLabel(modalFase.faseDestino)}</h3>
                        <button type="button" className="orcamento-modal-fechar" onClick={() => setModalFase(null)}>
                            <FiX />
                        </button>
                    </div>

                    <form onSubmit={confirmarFormularioFase} className="orcamento-fase-form">
                        {modalFase.faseDestino === "em_analise" && (
                            <>
                                <label>Você aprova a estrutura do orçamento?</label>
                                <select value={formFase.aprova_estrutura} onChange={e => setFormFase(p => ({ ...p, aprova_estrutura: e.target.value }))}>
                                    <option value="Sim">Sim</option>
                                    <option value="Não">Não</option>
                                </select>
                                {formFase.aprova_estrutura === "Não" && (
                                    <>
                                        <label>O que precisa ser revisado? *</label>
                                        <textarea rows={6} value={formFase.motivo_revisao} onChange={e => setFormFase(p => ({ ...p, motivo_revisao: e.target.value }))} />
                                    </>
                                )}
                            </>
                        )}

                        {modalFase.faseDestino === "envio_proposta" && (
                            <>
                                <label>O orçamento foi enviado por qual canal? *</label>
                                <input type="text" value={formFase.canal_envio} onChange={e => setFormFase(p => ({ ...p, canal_envio: e.target.value }))} />
                                <label>A quem o orçamento foi enviado? *</label>
                                <input type="text" value={formFase.destinatario_envio} onChange={e => setFormFase(p => ({ ...p, destinatario_envio: e.target.value }))} />
                            </>
                        )}

                    
                                               {modalFase.faseDestino === "fechamento" && (
                            <>
                                <label>Condições de pagamento</label>
                                <select value={formFase.condicao_pagamento} onChange={e => setFormFase(p => ({ ...p, condicao_pagamento: e.target.value }))}>
                                    {FORMAS_PAGAMENTO.map(fp => <option key={fp} value={fp}>{fp}</option>)}
                                </select>

                                <label>Parcelamento</label>
                                <select value={formFase.parcelamento} onChange={e => setFormFase(p => ({ ...p, parcelamento: e.target.value }))}>
                                    <option value="Não">Não</option>
                                    <option value="Sim">Sim</option>
                                </select>

                                {formFase.parcelamento === "Sim" && (
                                    <>
                                        <label>Número de parcelas</label>
                                        <select value={formFase.parcelas} onChange={e => setFormFase(p => ({ ...p, parcelas: e.target.value }))}>
                                            {Array.from({ length: 11 }, (_, i) => `${i + 2}x`).map(p => <option key={p} value={p}>{p}</option>)}
                                        </select>
                                    </>
                                )}

                                <label>Detalhes</label>
                                <textarea rows={3} value={formFase.detalhes_alinhamento} onChange={e => setFormFase(p => ({ ...p, detalhes_alinhamento: e.target.value }))} />

                                <label>Data prevista para entrega do projeto</label>
                                <input type="date" value={formFase.data_entrega_projeto} onChange={e => setFormFase(p => ({ ...p, data_entrega_projeto: e.target.value }))} />

                                <label>Previsão de medição - Piso/Forro</label>
                                <input type="date" value={formFase.previsao_medicao_piso_forro} onChange={e => setFormFase(p => ({ ...p, previsao_medicao_piso_forro: e.target.value }))} />

                                <label>Previsão de medição - Bancadas</label>
                                <input type="date" value={formFase.previsao_medicao_bancadas} onChange={e => setFormFase(p => ({ ...p, previsao_medicao_bancadas: e.target.value }))} />

                                <label>A reunião de onboarding deve acontecer?</label>
                                <select value={formFase.reuniao_onboarding} onChange={e => setFormFase(p => ({ ...p, reuniao_onboarding: e.target.value }))}>
                                    <option value="Sim">Sim</option>
                                    <option value="Não">Não</option>
                                </select>

                                <label>Motivo ({formFase.reuniao_onboarding}) *</label>
                                <textarea rows={3} value={formFase.motivo_onboarding} onChange={e => setFormFase(p => ({ ...p, motivo_onboarding: e.target.value }))} />

                                <label>Quem deverá receber o cronograma e os relatórios</label>
                                <input type="text" value={formFase.destinatario_cronograma} onChange={e => setFormFase(p => ({ ...p, destinatario_cronograma: e.target.value }))} />

                                <label>Observação para produção</label>
                                <textarea rows={4} value={formFase.observacao_producao} onChange={e => setFormFase(p => ({ ...p, observacao_producao: e.target.value }))} />
                            </>
                        )}

                        {modalFase.faseDestino === "validacao_venda" && (
                            <div className="orcamento-checklist-validacao">
                                {CHECKLIST_VALIDACAO_VENDA.map(item => (
                                    <label key={item}>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(formFase.checklist?.[item])}
                                            onChange={e => setFormFase(p => ({ ...p, checklist: { ...p.checklist, [item]: e.target.checked } }))}
                                        />
                                        <span>{item}</span>
                                    </label>
                                ))}
                            </div>
                        )}

                        <div className="orcamento-modal-acoes" style={{ marginTop: "16px" }}>
                            <button type="button" className="orcamento-modal-cancelar" onClick={() => setModalFase(null)}>Cancelar</button>
                            {modalFase.faseDestino === "validacao_venda" ? (
                                <>
                                    <button type="button" style={{ background: "#dc2626", color: "#fff", border: "1px solid #dc2626" }} onClick={e => confirmarFormularioFase(e, "revisar")}>Revisar</button>
                                    <button type="submit" className="orcamento-modal-confirmar">Confirmar</button>
                                </>
                            ) : (
                                <button type="submit" className="orcamento-modal-confirmar">Salvar e Avançar</button>
                            )}
                        </div>
                    </form>
                </div>
            </div>
        );
    };


    if (!isEditor) {

        const totalOrcamentos = listaOrcamentos.length;
        const totalRascunhos = listaOrcamentos.filter(
            item => item.status === "rascunho"
        ).length;
        const totalAnalise = listaOrcamentos.filter(
            item => item.status === "em_analise"
        ).length;
        const totalAprovados = listaOrcamentos.filter(
            item => item.status === "aprovado"
        ).length;
        const totalCancelados = listaOrcamentos.filter(
            item => item.status === "cancelado"
        ).length;

        return (
            <div className="tabela-orcamento-page tabela-orcamento-lista-page">

                                              {avisoPersonalizado && (
                    <div
                        className={`orcamento-toast orcamento-toast-${avisoPersonalizado.tipo}`}
                        role="alert"
                        style={{
                            zIndex: 999999,
                            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.35)"
                        }}
                    >


        <span>{avisoPersonalizado.mensagem}</span>

        <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => setAvisoPersonalizado(null)}
        >
            <FiX />
        </button>
    </div>
)}

{confirmacaoPersonalizada && (
    <div className="orcamento-modal-overlay">
        <div
            className="orcamento-modal"
            role="dialog"
            aria-modal="true"
        >
            <h3>Confirmar ação</h3>

            <p>{confirmacaoPersonalizada.mensagem}</p>

            <div className="orcamento-modal-acoes">
                <button
                    type="button"
                    className="orcamento-modal-cancelar"
                    onClick={() => setConfirmacaoPersonalizada(null)}
                >
                    Cancelar
                </button>

                <button
                    type="button"
                    className="orcamento-modal-confirmar"
                    onClick={async () => {
                        const confirmar =
                            confirmacaoPersonalizada.onConfirmar;

                        setConfirmacaoPersonalizada(null);

                        if (confirmar) {
                            await confirmar();
                        }
                    }}
                >
                    Confirmar
                </button>
            </div>
        </div>
    </div>
)}

{confirmacaoExcluirOrcamento && (
    <div className="orcamento-modal-overlay" style={{ zIndex: 10000 }}>
        <div
            className="orcamento-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: "460px", width: "95%" }}
        >
            <h3 style={{ color: "#dc2626" }}>2ª Confirmação — Exclusão Permanente</h3>

            <p style={{ marginBottom: "12px" }}>
                Você está prestes a excluir definitivamente o orçamento{" "}
                <strong>"{confirmacaoExcluirOrcamento.nome}"</strong>.
            </p>

            <p style={{ marginBottom: "8px", fontSize: "13px" }}>
                Escreva <strong>"Excluir"</strong> exatamente como está para excluir:
            </p>

            <input
                type="text"
                value={textoConfirmacaoExclusao}
                onChange={e => setTextoConfirmacaoExclusao(e.target.value)}
                placeholder="Digite Excluir"
                autoFocus
                style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid #d1d5db",
                    marginBottom: "16px",
                    fontSize: "14px"
                }}
            />

            <div className="orcamento-modal-acoes">
                <button
                    type="button"
                    className="orcamento-modal-cancelar"
                    onClick={() => {
                        setConfirmacaoExcluirOrcamento(null);
                        setTextoConfirmacaoExclusao("");
                    }}
                >
                    Cancelar
                </button>

                <button
                    type="button"
                    disabled={textoConfirmacaoExclusao !== "Excluir"}
                    style={{
                        background: textoConfirmacaoExclusao === "Excluir" ? "#dc2626" : "#e5e7eb",
                        color: textoConfirmacaoExclusao === "Excluir" ? "#ffffff" : "#9ca3af",
                        border: "none",
                        padding: "9px 16px",
                        borderRadius: "8px",
                        fontWeight: 700,
                        cursor: textoConfirmacaoExclusao === "Excluir" ? "pointer" : "not-allowed"
                    }}
                    onClick={async () => {
                        if (textoConfirmacaoExclusao !== "Excluir") return;
                        const alvo = confirmacaoExcluirOrcamento;
                        setConfirmacaoExcluirOrcamento(null);
                        setTextoConfirmacaoExclusao("");
                        await executarExclusaoOrcamentoDefinitiva(alvo);
                    }}
                >
                    Excluir definitivamente
                </button>
            </div>
        </div>
    </div>
)}


                <div className="tabela-orcamento-lista-topo">
                    <div>
                        <span className="tabela-orcamento-kicker">
                            COMERCIAL
                        </span>
                        <h1>Orçamentos</h1>
                        <p>
                            Gestão de orçamentos, versões e valores comerciais.
                        </p>
                    </div>

                    <div className="tabela-orcamento-lista-acoes">
                        <button
                            type="button"
                            className="orcamento-lista-refresh"
                            onClick={carregarListaOrcamentos}
                            disabled={carregandoLista}
                        >
                            <FiRefreshCw />
                            {carregandoLista ? "Atualizando..." : "Atualizar"}
                        </button>
{isAdminGeral && (
    <button
        type="button"
        className="orcamento-lista-refresh"
        onClick={() => {
            setNovaFaseForm({
                titulo: "",
                descricao: "",
                posicaoApos: "validacao_venda",
                fasesOrigem: ["validacao_venda"],
                campos: [{ label: "", tipo: "sim_nao" }],
                gatilhos: [{ campo: "", valor: "Sim", destino: "ganhos" }]
            });
            setModalGerenciarFases(true);
        }}
    >
        <FiPlus />
        Gerenciar fases
    </button>
)}


                        <button
                            type="button"
                            className="orcamento-salvar"
                            onClick={abrirNovoOrcamento}
                        >
                            <FiPlus />
                            Novo orçamento
                        </button>
                    </div>
                </div>

                                <div style={{ display: "flex", gap: "10px", marginBottom: "18px" }}>
                    <button
                        type="button"
                        className={abaPrincipalComercial === "kanban" ? "orcamento-salvar" : "orcamento-lista-refresh"}
                        onClick={() => setAbaPrincipalComercial("kanban")}
                    >
                        Kanban de Orçamentos
                    </button>
                    <button
                        type="button"
                        className={abaPrincipalComercial === "relatorios" ? "orcamento-salvar" : "orcamento-lista-refresh"}
                        onClick={() => setAbaPrincipalComercial("relatorios")}
                    >
                        Relatório & Dashboards
                    </button>
                </div>

                {abaPrincipalComercial === "relatorios" ? (
                    <RelatorioOrcamentos
                        listaOrcamentos={listaOrcamentos}
                        fasesCompletas={fasesCompletas}
                        usuariosResponsaveis={usuariosResponsaveis}
                        statusLabel={statusLabel}
                        statusValue={statusValue}
                    />
                ) : (
                    <>

                <div className="orcamento-lista-resumo-grid">
                    <div className="orcamento-lista-resumo-card">
                        <span>Total</span>
                        <strong>{totalOrcamentos}</strong>
                    </div>
                    <div className="orcamento-lista-resumo-card">
                        <span>Rascunhos</span>
                        <strong>{totalRascunhos}</strong>
                    </div>
                    <div className="orcamento-lista-resumo-card">
                        <span>Em análise</span>
                        <strong>{totalAnalise}</strong>
                    </div>
                    <div className="orcamento-lista-resumo-card">
                        <span>Aprovados</span>
                        <strong>{totalAprovados}</strong>
                    </div>
                    <div className="orcamento-lista-resumo-card">
                        <span>Cancelados</span>
                        <strong>{totalCancelados}</strong>
                    </div>
                </div>

                {erroLista && (
                    <div className="orcamento-erro-base">
                        {erroLista}
                    </div>
                )}

                <section className="orcamento-lista-card">

    <div className="orcamento-lista-card-header">

        <div>
            <span>GESTÃO</span>
            <h2>Orçamentos cadastrados</h2>
        </div>

    </div>


  <div className="orcamento-lista-filtros" style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>

    <div className="orcamento-lista-pesquisa" style={{ flex: 1 }}>
        <FiSearch />
        <input
            type="text"
            value={pesquisaCliente}
            onChange={event => setPesquisaCliente(event.target.value)}
            placeholder="Pesquisar por cliente, orçamento ou vendedor..."
        />
        {pesquisaCliente && (
            <button
                type="button"
                className="orcamento-lista-pesquisa-limpar"
                onClick={() => setPesquisaCliente("")}
                title="Limpar pesquisa"
            >
                <FiX />
            </button>
        )}
    </div>

    {/* 👉 Seletor para filtrar os cards pela temperatura */}
    <select
        value={filtroTemperatura}
        onChange={e => setFiltroTemperatura(e.target.value)}
        style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #d1d5db" }}
    >
        <option value="">Todas as temperaturas</option>
        {OPCOES_TEMPERATURA.map(temp => (
            <option key={temp} value={temp}>
                Temperatura: {temp}
            </option>
        ))}
    </select>


  {/* Seletor para filtrar os cards por vencimento */}
    <select
        value={filtroVencimento}
        onChange={e => setFiltroVencimento(e.target.value)}
        style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #d1d5db" }}
    >
        <option value="">Todos os prazos</option>
        <option value="vencidos">Somente vencidos</option>
        <option value="no_prazo">Dentro do prazo</option>
    </select>

</div>
    

                  
{carregandoLista && listaOrcamentos.length === 0 ? (
    <div className="orcamento-lista-loading">
        Carregando orçamentos...
    </div>
) : orcamentosFiltrados.length === 0 ? (
    <div className="orcamento-lista-vazia">
        <strong>Nenhum orçamento encontrado</strong>
        <span>
            {pesquisaCliente
                ? "Tente pesquisar por outro cliente ou nome de orçamento."
                : "Crie o primeiro orçamento para começar."}
        </span>

        {!pesquisaCliente && (
            <button
                type="button"
                className="orcamento-salvar"
                onClick={abrirNovoOrcamento}
            >
                <FiPlus />
                Criar orçamento
            </button>
        )}
    </div>
) : (
    <div className="orcamento-kanban">

        {colunasKanban.map(coluna => {
            const itens = orcamentosPorStatus[coluna.status] || [];

            return (
                <section
    key={coluna.status}
    className={`
        orcamento-kanban-coluna
        orcamento-kanban-${coluna.status}
        ${colunaEmDestaque === coluna.status ? "orcamento-kanban-coluna-destacada" : ""}
    `}
    onDragOver={event =>
        arrastarSobreColuna(event, coluna.status)
    }
    onDragLeave={sairDaColuna}
    onDrop={event =>
        soltarOrcamentoNaColuna(event, coluna.status)
    }
>

                    <header className="orcamento-kanban-coluna-header">

                        <div className="orcamento-kanban-titulo">
                            <div>
                                <h3>{coluna.titulo}</h3>
                                <span>{coluna.descricao}</span>
                            </div>

                            <strong className="orcamento-kanban-contador">
                                {itens.length}
                            </strong>
                        </div>

                    </header>

                    <div className="orcamento-kanban-cartoes">

                                               {itens.length === 0 ? (
                            <div className="orcamento-kanban-vazio">
                                Nenhum orçamento nesta fase.
                            </div>
                        ) : (
                            itens.map(row => {
                                const vencido = estaVencido(
                                    row.data_vencimento,
                                    row.status
                                );
                                const textoRestante = obterTextoTempoRestante(
                                    row.data_vencimento,
                                    row.status
                                );

                                return (
                                    <article

                key={row.id}
                style={
                    vencido
                        ? {
                              border: "2px solid #dc2626",
                              backgroundColor: "#fef2f2"
                          }
                        : {}
                }
                className={`
                    orcamento-kanban-card
                    ${orcamentoArrastadoId === row.id ? "orcamento-kanban-card-arrastando" : ""}
                    ${orcamentoMovendoId === row.id ? "orcamento-kanban-card-movendo" : ""}
                `}
                draggable={!orcamentoMovendoId}
                onDragStart={event =>
                    iniciarArrasteOrcamento(event, row)
                }
                onDragEnd={() => {
                    setOrcamentoArrastadoId(null);
                    setColunaEmDestaque(null);
                }}
            >

                {/* TEMPERATURA E VENCIMENTO */}
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        marginBottom: "10px",
                        paddingBottom: "10px",
                        borderBottom: "1px solid #e5e7eb"
                    }}
                >
                    {/* Linha 1: Checklist de Temperatura */}
                    <div
                        style={{
                            display: "flex",
                            gap: "10px",
                            fontSize: "12px",
                            flexWrap: "wrap"
                        }}
                    >
                        {OPCOES_TEMPERATURA.map(temp => (
                            <label
                                key={temp}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    cursor: "pointer",
                                    fontWeight:
                                        normalizeText(row.temperatura) === normalizeText(temp)
                                            ? "bold"
                                            : "normal"
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={
                                        normalizeText(row.temperatura) === normalizeText(temp)
                                    }
                                    onChange={async () => {
                                        await supabase
                                            .from("orcamentos")
                                            .update({
                                                temperatura: temp,
                                                data_vencimento: `${obterDataVencimentoPadrao()}T23:59:59`
                                            })
                                            .eq("id", row.id);

                                        await carregarListaOrcamentos();
                                    }}
                                />
                                <span>{temp}</span>
                            </label>
                        ))}
                    </div>

                    {/* Linha 2: "Vence em" + Data + Contador "Restam X dias" */}
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "6px",
                            flexWrap: "wrap",
                            fontSize: "11px"
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                            <span style={{ color: "#765c4a", fontWeight: 700 }}>
                                Vence em:
                            </span>
                            <input
                                type="date"
                                value={
                                    row.data_vencimento
                                        ? String(row.data_vencimento).slice(0, 10)
                                        : ""
                                }
                                title="Data de vencimento"
                                onChange={async e => {
                                    if (!e.target.value) return;

                                    await supabase
                                        .from("orcamentos")
                                        .update({
                                            data_vencimento: `${e.target.value}T23:59:59`
                                        })
                                        .eq("id", row.id);

                                    await carregarListaOrcamentos();
                                }}
                            />
                        </div>

                        {textoRestante && (
                            <span
                                style={
                                    vencido
                                        ? {
                                              background: "#dc2626",
                                              color: "#fff",
                                              padding: "3px 7px",
                                              borderRadius: "5px",
                                              fontWeight: "bold",
                                              fontSize: "10px"
                                          }
                                        : {
                                              background: "#f3e5d2",
                                              color: "#7f4d16",
                                              padding: "3px 7px",
                                              borderRadius: "5px",
                                              fontWeight: "bold",
                                              fontSize: "10px"
                                          }
                                }
                            >
                                                                {textoRestante}
                            </span>
                        )}
                    </div>
                </div>

            


            {/* TOPO */}
            <div className="orcamento-kanban-card-topo">

                <span className="orcamento-kanban-codigo">
                    {row.codigo || "Sem código"}
                </span>

                <span className="orcamento-lista-versao">
                    V{row.versao_atual || 1}
                </span>

            </div>

            <h4>
                {row.nome || "Orçamento sem nome"}
            </h4>

            {/* DADOS */}
            <div className="orcamento-kanban-dados">

                <div>
                    <span>Cliente</span>
                    <strong>{row.cliente || "—"}</strong>
                </div>

                <div>
                    <span>Arquiteto / Empresa</span>
                    <strong>{row.arquiteto_empresa || "—"}</strong>
                </div>

                

                <div>
                    <span>Vendedor responsável</span>
                    <strong>
                        {row.vendedor_responsavel_nome || "—"}
                    </strong>
                </div>

                <div>
                    <span>Cidade / Bairro</span>
                    <strong>
                        {[row.cidade, row.bairro]
                            .filter(Boolean)
                            .join(" — ") || "—"}
                    </strong>
                </div>

            </div>

            {/* VALORES */}
            <div className="orcamento-kanban-valores">

                <div>
                    <span>Valor mínimo</span>
                    <strong>
                        {money(row.valor_minimo_total)}
                    </strong>
                </div>

                <div>
                    <span>Preço final</span>
                    <strong>
                        {money(
                            Number(row.preco_final_todos_total) > 0
                                ? row.preco_final_todos_total
                                : row.preco_final_total
                        )}
                    </strong>
                </div>

            </div>

            {/* ATUALIZAÇÃO */}
            <div className="orcamento-kanban-atualizacao">
                Atualizado em{" "}
                {row.updated_at
                    ? new Date(row.updated_at).toLocaleString(
                          "pt-BR",
                          {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit"
                          }
                      )
                    : "—"}
            </div>

            {/* AÇÕES */}
            <div className="orcamento-kanban-acoes">

                <button
                    type="button"
                    className="orcamento-lista-editar"
                    onClick={async () => {
                        setCardDetalhes({
                            ...row,
                            data_vencimento: row.data_vencimento
                                ? String(row.data_vencimento).slice(0, 10)
                                : ""
                        });

                        setAbaCardDetalhes("info");
                        setEditandoHistoricoId(null)
                        setCarregandoHistorico(true);

                        const { data } = await supabase
                            .from("orcamento_historico_fases")
                            .select("*")
                            .eq("orcamento_id", row.id)
                            .order("created_at", {
                                ascending: false
                            });

                        setHistoricoCard(data || []);
                        setCarregandoHistorico(false);
                    }}
                    title="Abrir informações, histórico e comentários"
                >
                    Informações
                </button>

               <button
    type="button"
    className="orcamento-lista-editar"
    onClick={() => editarOrcamento(row)}
    title={
        ["estruturacao_proposta", "revisao_proposta"].includes(statusValue(row.status))
            ? "Editar planilha do orçamento"
            : "Visualizar orçamento completo"
    }
>
    <FiEdit2 />
    {["estruturacao_proposta", "revisao_proposta"].includes(statusValue(row.status))
        ? "Planilha"
        : "Ver orçamento"}
</button>

                                <button
                    type="button"
                    className="orcamento-lista-excluir"
                    onClick={() => excluirOrcamento(row)}
                    title="Excluir orçamento"
                >
                    <FiTrash2 />
                </button>

            </div>

        </article>
                                );
                            })
                        )}

                    </div>




                </section>
            );
        })}

    </div>
    
)}
</section>
</>
                )}

                {modalNovoOrcamentoAberto && (
                    <div className="orcamento-modal-overlay">
                        <div className="orcamento-modal" style={{ maxWidth: "720px", width: "95%", maxHeight: "90vh", overflowY: "auto" }}>
                            <h3>Novo Orçamento — Informações Iniciais</h3>
                            <form onSubmit={confirmarCriacaoInicialOrcamento} className="orcamento-form-grid">
                                <div className="orcamento-field">
                                    <label>Nome do orçamento *</label>
                                    <input type="text" required value={dadosNovoOrcamento.nome} onChange={e => setDadosNovoOrcamento(p => ({ ...p, nome: e.target.value }))} />
                                </div>
                                <div className="orcamento-field">
                                    <label>Cliente</label>
                                    <input type="text" value={dadosNovoOrcamento.cliente} onChange={e => setDadosNovoOrcamento(p => ({ ...p, cliente: e.target.value }))} />
                                </div>
                                <div className="orcamento-field">
                                    <label>Vendedor responsável</label>
                                    <select value={dadosNovoOrcamento.vendedor_responsavel_id} onChange={e => setDadosNovoOrcamento(p => ({ ...p, vendedor_responsavel_id: e.target.value }))}>
                                        <option value="">Selecione o vendedor</option>
                                        {usuariosResponsaveis.map(u => <option key={u.id} value={u.id}>{u.nome || u.username || u.email}</option>)}
                                    </select>
                                </div>
                                <div className="orcamento-field">
                                    <label>Arquiteto / Empresa</label>
                                    <select
                                        value={arquitetoManualNovo ? "__manual__" : dadosNovoOrcamento.arquiteto_empresa}
                                        onChange={e => {
                                            if (e.target.value === "__manual__") {
                                                setArquitetoManualNovo(true);
                                                setDadosNovoOrcamento(p => ({ ...p, arquiteto_empresa: "" }));
                                            } else {
                                                setArquitetoManualNovo(false);
                                                setDadosNovoOrcamento(p => ({ ...p, arquiteto_empresa: e.target.value }));
                                            }
                                        }}
                                    >
                                        <option value="">Selecione</option>
                                        {arquitetosParceiros.map(u => {
                                            const nome = u.nome || u.username || u.email;
                                            return <option key={u.id} value={nome}>{nome}</option>;
                                        })}
                                        <option value="__manual__">Outro / não cadastrado</option>
                                    </select>
                                    {arquitetoManualNovo && (
                                        <input type="text" placeholder="Digite o nome do arquiteto/empresa" value={dadosNovoOrcamento.arquiteto_empresa} onChange={e => setDadosNovoOrcamento(p => ({ ...p, arquiteto_empresa: e.target.value }))} />
                                    )}
                                </div>
                                <div className="orcamento-field">
                                    <label>Perfil do cliente</label>
                                    <select value={dadosNovoOrcamento.perfil_cliente} onChange={e => setDadosNovoOrcamento(p => ({ ...p, perfil_cliente: e.target.value }))}>
                                        <option value="">Selecione</option>
                                        {OPCOES_PERFIL_CLIENTE.map(op => <option key={op} value={op}>{op}</option>)}
                                    </select>
                                </div>
                                <div className="orcamento-field">
                                    <label>Referência</label>
                                    <select value={dadosNovoOrcamento.referencia} onChange={e => setDadosNovoOrcamento(p => ({ ...p, referencia: e.target.value }))}>
                                        <option value="">Selecione</option>
                                        {OPCOES_REFERENCIA.map(op => <option key={op} value={op}>{op}</option>)}
                                    </select>
                                </div>
                                <div className="orcamento-field">
                                    <label>Caminho do cliente</label>
                                    <select value={dadosNovoOrcamento.caminho_cliente} onChange={e => setDadosNovoOrcamento(p => ({ ...p, caminho_cliente: e.target.value }))}>
                                        <option value="">Selecione</option>
                                        {OPCOES_CAMINHO_CLIENTE.map(op => <option key={op} value={op}>{op}</option>)}
                                    </select>
                                </div>
                                <div className="orcamento-field">
                                    <label>Cidade (selecione ou digite para cadastrar)</label>
                                    <input type="text" list="lista-cidades-orcamento" value={dadosNovoOrcamento.cidade} onChange={e => setDadosNovoOrcamento(p => ({ ...p, cidade: e.target.value }))} placeholder="Digite ou escolha a cidade..." />
                                    <datalist id="lista-cidades-orcamento">
    {sugestoesCidades.map(nome => <option key={nome} value={nome} />)}
</datalist>

                                </div>
                                <div className="orcamento-field">
                                    <label>Bairro (selecione ou digite para cadastrar)</label>
                                    <input
    type="text"
    list="lista-bairros-orcamento"
    value={dadosNovoOrcamento.bairro}
    onChange={e => {
        const novoBairro = e.target.value;
        const cidadeEncontrada = mapaBairroParaCidade.get(normalizeText(novoBairro));
        setDadosNovoOrcamento(p => ({
            ...p,
            bairro: novoBairro,
            cidade: !p.cidade.trim() && cidadeEncontrada ? cidadeEncontrada : p.cidade
        }));
    }}
    placeholder="Digite ou escolha o bairro..."
/>

                                    <datalist id="lista-bairros-orcamento">
    {sugestoesBairros.map(nome => <option key={nome} value={nome} />)}
</datalist>

                                </div>
                                                                                              <div className="orcamento-modal-acoes" style={{ gridColumn: "1 / -1" }}>
                                    <button type="button" className="orcamento-modal-cancelar" onClick={() => setModalNovoOrcamentoAberto(false)}>Cancelar</button>
                                    <button type="submit" className="orcamento-modal-confirmar">Gerar Orçamento</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {renderModalFase()}
{modalGerenciarFases && (
    <div className="orcamento-modal-overlay" style={{ zIndex: 10000 }}>
        <div className="orcamento-modal" style={{ maxWidth: "780px", width: "95%", maxHeight: "90vh", overflowY: "auto" }}>
            <div className="orcamento-modal-header">
                <h3>Gerenciar Fases do Pipeline</h3>
                <button
                    type="button"
                    className="orcamento-modal-fechar"
                    onClick={() => {
                        setModalGerenciarFases(false);
                        setEditandoFaseConfigId(null);
                    }}
                >
                    <FiX />
                </button>
            </div>

            {fasesCompletas.length > 0 && (
                <div style={{ marginBottom: "18px", padding: "12px", background: "#faf7f2", borderRadius: "8px", border: "1px solid #e7ded6" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <strong style={{ fontSize: "12px", color: "#4b2108" }}>
                            Fases cadastradas no pipeline ({fasesCompletas.length}):
                        </strong>

                        {editandoFaseConfigId && (
                            <button
                                type="button"
                                className="orcamento-lista-refresh"
                                style={{ padding: "4px 10px", fontSize: "12px" }}
                                onClick={() => {
                                    setEditandoFaseConfigId(null);
                                    setNovaFaseForm({
                                        titulo: "",
                                        descricao: "",
                                        posicaoApos: "validacao_venda",
                                        fasesOrigem: ["validacao_venda"],
                                        campos: [{ label: "", tipo: "sim_nao" }],
                                        gatilhos: [{ campo: "", valor: "Sim", destino: "ganhos" }]
                                    });
                                }}
                            >
                                <FiPlus /> Criar nova fase
                            </button>
                        )}
                    </div>

                    {fasesCompletas.map(faseItem => {
                        const fc = faseItem.custom;
                        const emEdicao = editandoFaseConfigId === fc?.id;

                        return (
                            <div
                                key={faseItem.status}
                                style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    padding: "8px",
                                    borderRadius: "6px",
                                    background: emEdicao ? "#fef3c7" : "transparent",
                                    borderBottom: "1px solid #eee"
                                }}
                            >
                                <span style={{ fontSize: "13px" }}>
                                    <strong>{faseItem.titulo}</strong>{" "}
                                    <small style={{ color: "#766a61" }}>
                                        {fc?.posicao_apos ? `(após "${statusLabel(fc.posicao_apos)}")` : "(Inicial)"}
                                    </small>
                                </span>

                                <div style={{ display: "flex", gap: "6px" }}>
                                    <button
                                        type="button"
                                        className="orcamento-lista-editar"
                                        title="Visualizar / Editar fase"
                                        onClick={() => {
                                            if (!fc?.id) {
                                                mostrarAviso("Aguarde o carregamento das fases no banco.");
                                                return;
                                            }
                                            setEditandoFaseConfigId(fc.id);
                                            setNovaFaseForm({
                                                titulo: fc.titulo || "",
                                                descricao: fc.descricao || "",
                                                posicaoApos: fc.posicao_apos || "",
                                                fasesOrigem: Array.isArray(fc.fases_origem_permitidas) ? fc.fases_origem_permitidas : [],
                                                campos: Array.isArray(fc.campos_form) && fc.campos_form.length > 0
                                                    ? fc.campos_form.map(c => ({
                                                        ...c,
                                                        opcoesTexto: Array.isArray(c.opcoes) ? c.opcoes.join(", ") : ""
                                                    }))
                                                    : [{ label: "", tipo: "sim_nao" }],
                                                gatilhos: Array.isArray(fc.gatilhos) && fc.gatilhos.length > 0
                                                    ? fc.gatilhos
                                                    : [{ campo: "", valor: "Sim", destino: "ganhos" }]
                                            });
                                        }}
                                    >
                                        <FiEdit2 />
                                    </button>
                                    <button
                                        type="button"
                                        className="orcamento-lista-excluir"
                                        title="Excluir fase"
                                        onClick={async () => {
                                            const qtdCards = listaOrcamentos.filter(o => statusValue(o.status) === faseItem.status).length;
                                            if (qtdCards > 0) {
                                                mostrarAviso(`Não é possível excluir "${faseItem.titulo}" porque existem ${qtdCards} orçamento(s) nesta fase.`);
                                                return;
                                            }
                                            if (!window.confirm(`Deseja realmente excluir a fase "${faseItem.titulo}"?`)) return;

                                            await supabase.from("orcamento_fases_config").delete().eq("id", fc.id);
                                            if (editandoFaseConfigId === fc.id) {
                                                setEditandoFaseConfigId(null);
                                            }
                                            await carregarFasesCustomizadas();
                                            mostrarAviso(`Fase "${faseItem.titulo}" excluída.`, "sucesso");
                                        }}
                                    >
                                        <FiTrash2 />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <h4 style={{ marginBottom: "10px", color: "#4b2108" }}>
                {editandoFaseConfigId ? `Editando fase: ${novaFaseForm.titulo}` : "Criar nova fase"}
            </h4>

            <form
                onSubmit={async e => {
                    e.preventDefault();
                    const tituloLimpo = novaFaseForm.titulo.trim();
                    if (!tituloLimpo) {
                        mostrarAviso("Informe o nome da fase.");
                        return;
                    }

                    const camposValidos = novaFaseForm.campos.filter(c => c.label.trim());
                    const gatilhosValidos = novaFaseForm.gatilhos.filter(g => g.campo.trim() && g.destino);

                    if (editandoFaseConfigId) {
                        const { error } = await supabase
                            .from("orcamento_fases_config")
                            .update({
                                titulo: tituloLimpo,
                                descricao: novaFaseForm.descricao.trim() || "",
                                posicao_apos: novaFaseForm.posicaoApos || null,
                                fases_origem_permitidas: novaFaseForm.fasesOrigem,
                                campos_form: camposValidos,
                                gatilhos: gatilhosValidos
                            })
                            .eq("id", editandoFaseConfigId);

                        if (error) {
                            mostrarAviso(error.message || "Erro ao atualizar fase.");
                            return;
                        }

                        await carregarFasesCustomizadas();
                        setEditandoFaseConfigId(null);
                        mostrarAviso(`Fase "${tituloLimpo}" atualizada com sucesso!`, "sucesso");
                    } else {
                        const slug = normalizeText(tituloLimpo).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
                        if (fasesCompletas.some(f => f.status === slug)) {
                            mostrarAviso("Já existe uma fase com esse nome.");
                            return;
                        }

                        const { error } = await supabase.from("orcamento_fases_config").insert({
                            slug,
                            titulo: tituloLimpo,
                            descricao: novaFaseForm.descricao.trim() || "Fase personalizada",
                            posicao_apos: novaFaseForm.posicaoApos || null,
                            fases_origem_permitidas: novaFaseForm.fasesOrigem,
                            campos_form: camposValidos,
                            gatilhos: gatilhosValidos
                        });

                        if (error) {
                            mostrarAviso(error.message || "Erro ao criar nova fase.");
                            return;
                        }

                        await carregarFasesCustomizadas();
                        setModalGerenciarFases(false);
                        mostrarAviso(`Fase "${tituloLimpo}" criada com sucesso!`, "sucesso");
                    }
                                }}
                className="orcamento-fase-form"
            >
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>

                    <div>
                        <label>Nome da nova fase *</label>
                        <input
                            type="text"
                            required
                            placeholder="Ex: Conferência Técnica"
                            value={novaFaseForm.titulo}
                            onChange={e => setNovaFaseForm(p => ({ ...p, titulo: e.target.value }))}
                        />
                    </div>
                                        <div>
                        <label>Posição: inserir coluna logo após *</label>
                        <select
                            value={novaFaseForm.posicaoApos}
                            onChange={e => setNovaFaseForm(p => ({ ...p, posicaoApos: e.target.value }))}
                        >
                            <option value="">Início do pipeline (1ª coluna)</option>
                            {fasesCompletas.filter(f => f.status !== "perdidos").map(f => (
                                <option key={f.status} value={f.status}>
                                    Após "{f.titulo}"
                                </option>
                            ))}
                        </select>
                    </div>

                </div>

                <label>Descrição curta da coluna</label>
                <input
                    type="text"
                    placeholder="Ex: Validação técnica antes da aprovação"
                    value={novaFaseForm.descricao}
                    onChange={e => setNovaFaseForm(p => ({ ...p, descricao: e.target.value }))}
                />
                <label style={{ marginTop: "8px" }}>De quais fases os cards podem entrar aqui?</label>
                <div className="orcamento-checklist-validacao">
                    {fasesCompletas.filter(f => f.status !== "perdidos").map(f => (
                        <label key={f.status}>
                            <input
                                type="checkbox"
                                checked={novaFaseForm.fasesOrigem.includes(f.status)}
                                onChange={e => {
                                    const lista = e.target.checked
                                        ? [...novaFaseForm.fasesOrigem, f.status]
                                        : novaFaseForm.fasesOrigem.filter(s => s !== f.status);
                                    setNovaFaseForm(p => ({ ...p, fasesOrigem: lista }));
                                }}
                            />
                            <span>{f.titulo}</span>
                        </label>
                    ))}
                </div>

                <div style={{ marginTop: "12px", padding: "12px", background: "#fcfaf8", borderRadius: "8px", border: "1px solid #e7ded6" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <strong>Campos para preencher na fase</strong>
                        <button
    type="button"
    onClick={() => setNovaFaseForm(p => ({ ...p, campos: [...p.campos, { label: "", tipo: "sim_nao" }] }))}
    style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "6px 12px",
        borderRadius: "6px",
        border: "1px solid #d48821",
        background: "#fff",
        color: "#4b2108",
        fontSize: "12px",
        fontWeight: 700,
        cursor: "pointer",
        whiteSpace: "nowrap",
        width: "auto"
    }}
>
    <FiPlus />
    <span>Adicionar campo</span>
</button>

                    </div>
                   {novaFaseForm.campos.map((campo, idx) => (
    <div
        key={idx}
        style={{
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            marginBottom: "10px",
            paddingBottom: "8px",
            borderBottom: "1px dashed #e5e7eb"
        }}
    >
        <div style={{ display: "flex", gap: "8px" }}>
            <input
                type="text"
                placeholder="Pergunta ou nome do campo..."
                value={campo.label}
                onChange={e => {
                    const copia = [...novaFaseForm.campos];
                    copia[idx].label = e.target.value;
                    setNovaFaseForm(p => ({ ...p, campos: copia }));
                }}
                style={{ flex: 1 }}
            />
            <select
                value={campo.tipo}
                onChange={e => {
                    const copia = [...novaFaseForm.campos];
                    copia[idx].tipo = e.target.value;
                    if (e.target.value === "checkbox" && !copia[idx].opcoesTexto) {
                        copia[idx].opcoesTexto = "";
                    }
                    setNovaFaseForm(p => ({ ...p, campos: copia }));
                }}
                style={{ width: "145px" }}
            >
                <option value="sim_nao">Sim / Não</option>
                <option value="checkbox">Checkbox</option>
                <option value="texto">Texto</option>
                <option value="data">Data</option>
            </select>
            <button
                type="button"
                className="orcamento-lista-excluir"
                onClick={() =>
                    setNovaFaseForm(p => ({
                        ...p,
                        campos: p.campos.filter((_, i) => i !== idx)
                    }))
                }
            >
                <FiTrash2 />
            </button>
        </div>

        {campo.tipo === "checkbox" && (
            <input
                type="text"
                placeholder="Opções do checkbox separadas por vírgula (ex: Aprovado, Pendente, Reprovado)"
                value={campo.opcoesTexto || ""}
                onChange={e => {
                    const copia = [...novaFaseForm.campos];
                    copia[idx].opcoesTexto = e.target.value;
                    copia[idx].opcoes = e.target.value
                        .split(",")
                        .map(op => op.trim())
                        .filter(Boolean);
                    setNovaFaseForm(p => ({ ...p, campos: copia }));
                }}
                style={{ fontSize: "12px", background: "#fff" }}
            />
        )}
    </div>
))}

                </div>

                <div style={{ marginTop: "12px", padding: "12px", background: "#fcfaf8", borderRadius: "8px", border: "1px solid #e7ded6" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <strong>Gatilhos de movimentação automática</strong>
                        <button
    type="button"
    onClick={() => setNovaFaseForm(p => ({ ...p, gatilhos: [...p.gatilhos, { campo: "", valor: "Sim", destino: "ganhos" }] }))}
    style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "6px 12px",
        borderRadius: "6px",
        border: "1px solid #d48821",
        background: "#fff",
        color: "#4b2108",
        fontSize: "12px",
        fontWeight: 700,
        cursor: "pointer",
        whiteSpace: "nowrap",
        width: "auto"
    }}
>
    <FiPlus />
    <span>Adicionar gatilho</span>
</button>

                    </div>
                   {novaFaseForm.gatilhos.map((gatilho, idx) => {
    const campoSelecionado = novaFaseForm.campos.find(
        c => c.label.trim() === gatilho.campo
    );
    const ehSimNao = !campoSelecionado || campoSelecionado.tipo === "sim_nao";
    const ehCheckbox = campoSelecionado?.tipo === "checkbox";
    const opcoesCheckbox = Array.isArray(campoSelecionado?.opcoes) ? campoSelecionado.opcoes : [];
    const ehData = campoSelecionado?.tipo === "data";

    return (
        <div
            key={idx}
            style={{
                display: "grid",
                gridTemplateColumns: "1.3fr 1.1fr 1.2fr auto",
                gap: "6px",
                marginBottom: "8px",
                alignItems: "center"
            }}
        >
            <select
                value={gatilho.campo}
                onChange={e => {
                    const novoCampoLabel = e.target.value;
                    const defCampo = novaFaseForm.campos.find(
                        c => c.label.trim() === novoCampoLabel
                    );
                    const copia = [...novaFaseForm.gatilhos];
                    copia[idx].campo = novoCampoLabel;

                    if (defCampo?.tipo === "sim_nao") {
                        copia[idx].valor = "Sim";
                    } else if (defCampo?.tipo === "checkbox") {
                        copia[idx].valor = defCampo.opcoes?.[0] || "";
                    } else {
                        copia[idx].valor = "";
                    }

                    setNovaFaseForm(p => ({ ...p, gatilhos: copia }));
                }}
            >
                <option value="">Se o campo...</option>
                {novaFaseForm.campos
                    .filter(c => c.label.trim())
                    .map(c => (
                        <option key={c.label} value={c.label.trim()}>
                            {c.label.trim()}
                        </option>
                    ))}
            </select>

            {ehSimNao ? (
                <select
                    value={gatilho.valor || "Sim"}
                    onChange={e => {
                        const copia = [...novaFaseForm.gatilhos];
                        copia[idx].valor = e.target.value;
                        setNovaFaseForm(p => ({ ...p, gatilhos: copia }));
                    }}
                >
                    <option value="Sim">For igual a: Sim</option>
                    <option value="Não">For igual a: Não</option>
                </select>
            ) : ehCheckbox ? (
                <select
                    value={gatilho.valor || ""}
                    onChange={e => {
                        const copia = [...novaFaseForm.gatilhos];
                        copia[idx].valor = e.target.value;
                        setNovaFaseForm(p => ({ ...p, gatilhos: copia }));
                    }}
                >
                    <option value="">Se marcar...</option>
                    {opcoesCheckbox.map(op => (
                        <option key={op} value={op}>
                            Se marcar: {op}
                        </option>
                    ))}
                </select>
            ) : (
                <input
                    type={ehData ? "date" : "text"}
                    placeholder="For igual a..."
                    value={gatilho.valor}
                    onChange={e => {
                        const copia = [...novaFaseForm.gatilhos];
                        copia[idx].valor = e.target.value;
                        setNovaFaseForm(p => ({ ...p, gatilhos: copia }));
                    }}
                />
            )}

            <select
                value={gatilho.destino}
                onChange={e => {
                    const copia = [...novaFaseForm.gatilhos];
                    copia[idx].destino = e.target.value;
                    setNovaFaseForm(p => ({ ...p, gatilhos: copia }));
                }}
            >
                {fasesCompletas.map(f => (
                    <option key={f.status} value={f.status}>
                        Vai para: {f.titulo}
                    </option>
                ))}
            </select>

            <button
                type="button"
                className="orcamento-lista-excluir"
                onClick={() =>
                    setNovaFaseForm(p => ({
                        ...p,
                        gatilhos: p.gatilhos.filter((_, i) => i !== idx)
                    }))
                }
            >
                <FiTrash2 />
            </button>
        </div>
    );
})}


                </div>

                <div className="orcamento-modal-acoes" style={{ marginTop: "16px" }}>
                    <button type="button" className="orcamento-modal-cancelar" onClick={() => setModalGerenciarFases(false)}>
                        Cancelar
                    </button>
                    <button type="submit" className="orcamento-modal-confirmar">
                        Criar Fase
                    </button>
                </div>
            </form>
        </div>
    </div>
)}

                {cardDetalhes && (

                    <div className="orcamento-modal-overlay">
                        <div className="orcamento-modal" style={{ maxWidth: "760px", width: "95%", maxHeight: "90vh", overflowY: "auto" }}>
                            <div className="orcamento-modal-header">
    <h3>{cardDetalhes.nome}</h3>
    <button
        type="button"
        className="orcamento-modal-fechar"
        onClick={() => setCardDetalhes(null)}
    >
        <FiX />
    </button>
</div>

<div className="orcamento-modal-tabs">
    <button
        type="button"
        className={abaCardDetalhes === "info" ? "ativo" : ""}
        onClick={() => setAbaCardDetalhes("info")}
    >
        Informações
    </button>
    <button
        type="button"
        className={abaCardDetalhes === "historico" ? "ativo" : ""}
        onClick={() => setAbaCardDetalhes("historico")}
    >
        Informações Preenchidas (Fases)
    </button>
    <button
        type="button"
        className={abaCardDetalhes === "comentarios" ? "ativo" : ""}
        onClick={() => setAbaCardDetalhes("comentarios")}
    >
        Comentários
    </button>
</div>
                            {abaCardDetalhes === "info" && (
                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                                                               const { cidade: cidadeLimpa, bairro: bairroLimpo } = await garantirCidadeEBairroNoBanco(cardDetalhes.cidade, cardDetalhes.bairro);
                                        const novaData = obterDataVencimentoPadrao();
                                        await supabase.from("orcamentos").update({
                                            nome: cardDetalhes.nome,
                                            cliente: cardDetalhes.cliente,
                                            vendedor_responsavel_id: cardDetalhes.vendedor_responsavel_id || null,
                                            arquiteto_empresa: cardDetalhes.arquiteto_empresa || null,
                                            perfil_cliente: cardDetalhes.perfil_cliente || null,
                                            referencia: cardDetalhes.referencia || null,
                                            caminho_cliente: cardDetalhes.caminho_cliente || null,
                                            cidade: cidadeLimpa || null,
                                            bairro: bairroLimpo || null,
                                            temperatura: cardDetalhes.temperatura || null,
                                            data_vencimento: `${novaData}T23:59:59`
                                        }).eq("id", cardDetalhes.id);
                                        setCardDetalhes(p => ({ ...p, cidade: cidadeLimpa, bairro: bairroLimpo }));

                                        await carregarListaOrcamentos();
                                        mostrarAviso("Informações atualizadas e vencimento renovado para 7 dias.", "sucesso");
                                    }}
                                    className="orcamento-form-grid"
                                >
                                    <div className="orcamento-field"><label>Nome</label><input value={cardDetalhes.nome || ""} onChange={e => setCardDetalhes(p => ({ ...p, nome: e.target.value }))} /></div>
                                    <div className="orcamento-field"><label>Cliente</label><input value={cardDetalhes.cliente || ""} onChange={e => setCardDetalhes(p => ({ ...p, cliente: e.target.value }))} /></div>
                                    <div className="orcamento-field">
                                        <label>Vendedor responsável</label>
                                        <select value={cardDetalhes.vendedor_responsavel_id || ""} onChange={e => setCardDetalhes(p => ({ ...p, vendedor_responsavel_id: e.target.value }))}>
                                            <option value="">Selecione</option>
                                            {usuariosResponsaveis.map(u => <option key={u.id} value={u.id}>{u.nome || u.username || u.email}</option>)}
                                        </select>
                                    </div>
                                    <div className="orcamento-field"><label>Arquiteto / Empresa</label><input value={cardDetalhes.arquiteto_empresa || ""} onChange={e => setCardDetalhes(p => ({ ...p, arquiteto_empresa: e.target.value }))} /></div>
                                                                        <div className="orcamento-field">
                                        <label>Cidade</label>
                                        <input list="lista-cidades-detalhes" value={cardDetalhes.cidade || ""} onChange={e => setCardDetalhes(p => ({ ...p, cidade: e.target.value }))} />
                                        <datalist id="lista-cidades-detalhes">
    {sugestoesCidades.map(nome => <option key={nome} value={nome} />)}
</datalist>

                                    </div>
                                    <div className="orcamento-field">
                                        <label>Bairro</label>
                                        <input
    list="lista-bairros-detalhes"
    value={cardDetalhes.bairro || ""}
    onChange={e => {
        const novoBairro = e.target.value;
        const cidadeEncontrada = mapaBairroParaCidade.get(normalizeText(novoBairro));
        setCardDetalhes(p => ({
            ...p,
            bairro: novoBairro,
            cidade: !String(p.cidade || "").trim() && cidadeEncontrada ? cidadeEncontrada : p.cidade
        }));
    }}
/>

                                        <datalist id="lista-bairros-detalhes">
    {sugestoesBairros.map(nome => <option key={nome} value={nome} />)}
</datalist>

                                    </div>

                                    <div className="orcamento-field">
                                        <label>Perfil do cliente</label>
                                        <select value={cardDetalhes.perfil_cliente || ""} onChange={e => setCardDetalhes(p => ({ ...p, perfil_cliente: e.target.value }))}>
                                            <option value="">Selecione</option>
                                            {OPCOES_PERFIL_CLIENTE.map(op => <option key={op} value={op}>{op}</option>)}
                                        </select>
                                    </div>
                                    <div className="orcamento-field">
                                        <label>Referência</label>
                                        <select value={cardDetalhes.referencia || ""} onChange={e => setCardDetalhes(p => ({ ...p, referencia: e.target.value }))}>
                                            <option value="">Selecione</option>
                                            {OPCOES_REFERENCIA.map(op => <option key={op} value={op}>{op}</option>)}
                                        </select>
                                    </div>
                                    <div className="orcamento-field">
                                        <label>Caminho do cliente</label>
                                        <select value={cardDetalhes.caminho_cliente || ""} onChange={e => setCardDetalhes(p => ({ ...p, caminho_cliente: e.target.value }))}>
                                            <option value="">Selecione</option>
                                            {OPCOES_CAMINHO_CLIENTE.map(op => <option key={op} value={op}>{op}</option>)}
                                        </select>
                                    </div>

 
                                    <div className="orcamento-modal-acoes" style={{ gridColumn: "1 / -1" }}>
                                        <button type="submit" className="orcamento-modal-confirmar">Salvar Alterações</button>
                                    </div>
                                </form>
                            )}
                            

                                                                                    {abaCardDetalhes === "historico" && (
                                <div className="orcamento-historico-lista">
                                    {carregandoHistorico ? (
                                        <p>Carregando...</p>
                                    ) : (() => {
                                        const statusAtualCard = statusValue(cardDetalhes.status);

                                        return Object.entries(camposPorFaseCompletos)
                                            .map(([faseKey, camposPadrao]) => {
                                                const faseTitulo = statusLabel(faseKey);
                                                const registroSalvo = historicoCard.find(
                                                    reg =>
                                                        reg.fase_destino === faseTitulo &&
                                                        reg.dados_preenchidos &&
                                                        Object.keys(reg.dados_preenchidos).length > 0
                                                );

                                                const jaPassouPelaFase =
                                                    faseKey === statusAtualCard ||
                                                    Boolean(registroSalvo) ||
                                                    historicoCard.some(
                                                        reg =>
                                                            reg.fase_destino === faseTitulo ||
                                                            reg.fase_origem === faseTitulo
                                                    );

                                                const ultimaAtualizacao = registroSalvo?.created_at
                                                    ? new Date(registroSalvo.created_at).getTime()
                                                    : faseKey === statusAtualCard
                                                        ? Number.MAX_SAFE_INTEGER
                                                        : 0;

                                                return {
                                                    faseKey,
                                                    camposPadrao,
                                                    faseTitulo,
                                                    registroSalvo,
                                                    jaPassouPelaFase,
                                                    ultimaAtualizacao
                                                };
                                            })
                                            .filter(item => item.jaPassouPelaFase)
                                            .sort((a, b) => {
                                                if (a.ultimaAtualizacao === b.ultimaAtualizacao) return 0;
                                                if (a.ultimaAtualizacao === 0) return 1;
                                                if (b.ultimaAtualizacao === 0) return -1;
                                                return b.ultimaAtualizacao - a.ultimaAtualizacao;
                                            })
                                             .map(({ faseKey, camposPadrao, faseTitulo, registroSalvo }) => {
                                                const dadosAtuais = registroSalvo?.dados_preenchidos || {};
                                                const ehFaseAtual = faseKey === statusAtualCard;
                                                const faseCustomConfig = fasesCustomizadas.find(fc => fc.slug === faseKey);
                                                const camposGatilhoSet = new Set(
                                                    (faseCustomConfig?.gatilhos || [])
                                                        .map(g => g.campo?.trim())
                                                        .filter(Boolean)
                                                );

                                                const todasChavesFase = Object.keys({ ...camposPadrao, ...dadosAtuais });
                                                const chavesEditaveisFase = ehFaseAtual
                                                    ? todasChavesFase
                                                    : todasChavesFase.filter(chave => !camposGatilhoSet.has(chave));

                                                const podeEditarFase = ehFaseAtual || (Boolean(registroSalvo) && chavesEditaveisFase.length > 0);
                                                const estaEditando = editandoHistoricoId === faseKey;

                                                return (
                                                    <div key={faseKey} className="orcamento-historico-item">
                                                        <div className="orcamento-historico-topo">
                                                            <strong>
                                                                Fase: {faseTitulo}
                                                                {ehFaseAtual ? " (Atual)" : ""}
                                                            </strong>
                                                            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                                {registroSalvo ? (
                                                                    <span>
                                                                        Por <strong>{registroSalvo.autor_nome || "Sistema"}</strong> em{" "}
                                                                        {new Date(registroSalvo.created_at).toLocaleString("pt-BR")}
                                                                    </span>
                                                                ) : (
                                                                    <span style={{ color: "#9ca3af", fontSize: "12px" }}>Não preenchido</span>
                                                                )}
                                                                {podeEditarFase && !estaEditando && (
                                                                    <button
                                                                        type="button"
                                                                        className="orcamento-lista-editar"
                                                                        onClick={() => {
                                                                            setEditandoHistoricoId(faseKey);
                                                                            setDadosEdicaoHistorico({
                                                                                ...camposPadrao,
                                                                                ...dadosAtuais
                                                                            });
                                                                        }}
                                                                    >
                                                                        <FiEdit2 /> {registroSalvo ? "Editar" : "Preencher"}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    {estaEditando ? (
                                                        <div className="orcamento-fase-form">
                                                           {Object.keys({ ...camposPadrao, ...dadosEdicaoHistorico })
                                                               .filter(chave => ehFaseAtual || !camposGatilhoSet.has(chave))
                                                               .map(chave => {


                                                            const faseCustomConfig = fasesCustomizadas.find(fc => fc.slug === faseKey);
const campoCustomDef = faseCustomConfig?.campos_form?.find(c => c.label?.trim() === chave);

                                                                const valorAtual = String(dadosEdicaoHistorico[chave] ?? "");
                                                                const atualizarCampoEdicao = novoValor =>
                                                                    setDadosEdicaoHistorico(prev => ({ ...prev, [chave]: novoValor }));
if (
     campoCustomDef?.tipo === "sim_nao" ||
    chave === "Você aprova essa estruturação?" ||
    chave === "Você aprova a estrutura do orçamento?" ||
    chave === "Você aprova as alterações e revisões feitas no orçamento?" ||
    chave === "Você já enviou o PDF para o cliente?" ||
    chave === "O cliente concordou com as condições?" ||
    chave === "Finalizar fechamento e enviar para validação?" ||
    chave === "Reunião de onboarding deve acontecer?"
) {
    return (
        <div key={chave}>
            <label style={{ display: "block", marginBottom: "4px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
            <select value={valorAtual} onChange={e => atualizarCampoEdicao(e.target.value)}>
                <option value="Sim">Sim</option>
                <option value="Não">Não</option>
            </select>
        </div>
    );
}


if (chave === "Decisão da validação") {
    return (
        <div key={chave}>
            <label style={{ display: "block", marginBottom: "4px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
            <select value={valorAtual} onChange={e => atualizarCampoEdicao(e.target.value)}>
                <option value="Validar">Validar</option>
                <option value="Invalidar">Invalidar</option>
            </select>
        </div>
    );
}


                                                                if (chave === "Condições de pagamento") {
                                                                    return (
                                                                        <div key={chave}>
                                                                            <label style={{ display: "block", marginBottom: "4px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
                                                                            <select value={valorAtual} onChange={e => atualizarCampoEdicao(e.target.value)}>
                                                                                {FORMAS_PAGAMENTO.map(fp => <option key={fp} value={fp}>{fp}</option>)}
                                                                            </select>
                                                                        </div>
                                                                    );
                                                                }

                                                                if (chave === "Parcelamento") {
                                                                    const opcoesParcelamento = ["Não", ...Array.from({ length: 11 }, (_, i) => `Sim (${i + 2}x)`)];
                                                                    return (
                                                                        <div key={chave}>
                                                                            <label style={{ display: "block", marginBottom: "4px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
                                                                            <select value={valorAtual} onChange={e => atualizarCampoEdicao(e.target.value)}>
                                                                                {opcoesParcelamento.map(op => <option key={op} value={op}>{op}</option>)}
                                                                            </select>
                                                                        </div>
                                                                    );
                                                                }

                                                                if (chave === "Checklist validado" || chave === "Itens conferidos") {
                                                                    const selecionados = valorAtual && valorAtual !== "Nenhum" ? valorAtual.split(",").map(s => s.trim()) : [];
                                                                    return (
                                                                        <div key={chave}>
                                                                            <label style={{ display: "block", marginBottom: "6px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
                                                                            <div className="orcamento-checklist-validacao">
                                                                                {CHECKLIST_VALIDACAO_VENDA.map(itemCheck => (
                                                                                    <label key={itemCheck}>
                                                                                        <input
                                                                                            type="checkbox"
                                                                                            checked={selecionados.includes(itemCheck)}
                                                                                            onChange={e => {
                                                                                                const novaLista = e.target.checked
                                                                                                    ? [...selecionados, itemCheck]
                                                                                                    : selecionados.filter(i => i !== itemCheck);
                                                                                                atualizarCampoEdicao(novaLista.length ? novaLista.join(", ") : "Nenhum");
                                                                                            }}
                                                                                        />
                                                                                        <span>{itemCheck}</span>
                                                                                    </label>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                }
                                                                if (chave === "Motivo da perda") {
    const selecionados = valorAtual && valorAtual !== "Nenhum" ? valorAtual.split(",").map(s => s.trim()) : [];
    return (
        <div key={chave}>
            <label style={{ display: "block", marginBottom: "6px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
            <div className="orcamento-checklist-validacao">
                {MOTIVOS_PERDA_ORCAMENTO.map(motivo => (
                    <label key={motivo}>
                        <input
                            type="checkbox"
                            checked={selecionados.includes(motivo)}
                            onChange={e => {
                                const novaLista = e.target.checked
                                    ? [...selecionados, motivo]
                                    : selecionados.filter(i => i !== motivo);
                                atualizarCampoEdicao(novaLista.length ? novaLista.join(", ") : "Nenhum");
                            }}
                        />
                        <span>{motivo}</span>
                    </label>
                ))}
            </div>
        </div>
    );
}
if (campoCustomDef?.tipo === "checkbox") {
    const opcoesLista = Array.isArray(campoCustomDef.opcoes) ? campoCustomDef.opcoes : [];
    const selecionados = valorAtual && valorAtual !== "Nenhum" ? valorAtual.split(",").map(s => s.trim()) : [];
    return (
        <div key={chave}>
            <label style={{ display: "block", marginBottom: "6px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
            <div className="orcamento-checklist-validacao">
                {opcoesLista.map(opcaoItem => (
                    <label key={opcaoItem}>
                        <input
                            type="checkbox"
                            checked={selecionados.includes(opcaoItem)}
                            onChange={e => {
                                const novaLista = e.target.checked
                                    ? [...selecionados, opcaoItem]
                                    : selecionados.filter(i => i !== opcaoItem);
                                atualizarCampoEdicao(novaLista.length ? novaLista.join(", ") : "Nenhum");
                            }}
                        />
                        <span>{opcaoItem}</span>
                    </label>
                ))}
            </div>
        </div>
    );
}

                                                                const ehData =
    campoCustomDef?.tipo === "data" ||
    chave.toLowerCase().includes("data") ||
    chave.toLowerCase().includes("previsão");

                                                                const ehTextoLongo = valorAtual.length > 60 || /revisado|observa|detalhes|motivo/i.test(chave);

                                                                return (
                                                                    <div key={chave}>
                                                                        <label style={{ display: "block", marginBottom: "4px", fontSize: "12px", fontWeight: 700, color: "#765c4a" }}>{chave}</label>
                                                                        {ehTextoLongo ? (
                                                                            <textarea rows={3} value={valorAtual === "—" ? "" : valorAtual} onChange={e => atualizarCampoEdicao(e.target.value)} />
                                                                        ) : (
                                                                            <input type={ehData ? "date" : "text"} value={valorAtual === "—" ? "" : valorAtual} onChange={e => atualizarCampoEdicao(e.target.value)} />
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                            <div className="orcamento-modal-acoes" style={{ marginTop: "10px" }}>
                                                                <button type="button" className="orcamento-modal-cancelar" onClick={() => { setEditandoHistoricoId(null); setDadosEdicaoHistorico({}); }}>
                                                                    Cancelar
                                                                </button>
                                                                <button type="button" className="orcamento-modal-confirmar" onClick={() => salvarFormularioFasePeloCard(faseKey, registroSalvo?.id || null)}>
                                                                    Salvar
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ) : registroSalvo ? (
                                                        <div className="orcamento-historico-campos">
                                                            {Object.entries(dadosAtuais).map(([chave, valor]) => {
                                                                const strVal = String(valor ?? "");
                                                                const valorFormatado = /^\d{4}-\d{2}-\d{2}$/.test(strVal) ? strVal.split("-").reverse().join("/") : (strVal || "—");
                                                                return (
                                                                    <div key={chave} className="orcamento-historico-linha">
                                                                        <strong>{chave}:</strong> <span>{valorFormatado}</span>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                                                                             ) : null}
                                                </div>
                                            );
                                        });
                                    })()}


                                    {/* LINHA DO TEMPO COMPLETA DE MOVIMENTAÇÕES */}
                                    {!carregandoHistorico && historicoCard.filter(h => h.tipo !== "comentario").length > 0 && (
                                        <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #e5e7eb" }}>
                                            <strong style={{ display: "block", marginBottom: "12px", fontSize: "13px", color: "#4b2108" }}>
                                                Histórico de movimentações (mais recentes primeiro)
                                            </strong>

                                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                {historicoCard
                                                    .filter(h => h.tipo !== "comentario")
                                                    .map(mov => {
                                                        const dataFormatada = mov.created_at
                                                            ? new Date(mov.created_at).toLocaleString("pt-BR", {
                                                                  day: "2-digit",
                                                                  month: "2-digit",
                                                                  year: "numeric",
                                                                  hour: "2-digit",
                                                                  minute: "2-digit"
                                                              }).replace(",", " -")
                                                            : "—";

                                                        const tituloMov =
                                                            mov.tipo === "formulario_fase"
                                                                ? `Preencheu formulário da fase "${mov.fase_destino}"`
                                                                : mov.fase_origem && mov.fase_origem !== mov.fase_destino
                                                                    ? `Movido de "${mov.fase_origem}" para "${mov.fase_destino}"`
                                                                    : `Entrou na fase "${mov.fase_destino}"`;

                                                        return (
                                                            <div
                                                                key={mov.id}
                                                                style={{
                                                                    padding: "10px 12px",
                                                                    borderRadius: "8px",
                                                                    background: mov.destaque_vermelho ? "#fef2f2" : "#faf7f2",
                                                                    border: `1px solid ${mov.destaque_vermelho ? "#fecaca" : "#e7ded6"}`,
                                                                    fontSize: "12px",
                                                                    display: "flex",
                                                                    justifyContent: "space-between",
                                                                    alignItems: "center",
                                                                    gap: "10px",
                                                                    flexWrap: "wrap"
                                                                }}
                                                            >
                                                                <div>
                                                                    <strong style={{ color: mov.destaque_vermelho ? "#b91c1c" : "#2f2118" }}>
                                                                        {tituloMov}
                                                                    </strong>
                                                                    <span style={{ display: "block", color: "#766a61", marginTop: "2px" }}>
                                                                        Por {mov.autor_nome || "Sistema"}
                                                                    </span>
                                                                </div>
                                                                <span style={{ fontWeight: 700, color: "#765c4a", whiteSpace: "nowrap" }}>
                                                                    {dataFormatada}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}



                                                          {abaCardDetalhes === "comentarios" && (
                                <div className="orcamento-comentarios-area">
                                    <div className="orcamento-comentario-form">
                                        <textarea
                                            rows={2}
                                            placeholder="Escreva um comentário..."
                                            value={novoComentarioCard}
                                            onChange={e => setNovoComentarioCard(e.target.value)}
                                        />
                                                                                                                        <button
                                            type="button"
                                            className="orcamento-modal-confirmar"
                                            onClick={async () => {
                                                if (!novoComentarioCard.trim()) {
                                                    mostrarAviso("Digite um comentário antes de enviar.");
                                                    return;
                                                }
                                                const autor = await obterUsuarioLogadoInfo();
                                                const { error: commentError } = await supabase
                                                    .from("orcamento_historico_fases")
                                                    .insert({
                                                        orcamento_id: cardDetalhes.id,
                                                        fase_destino: statusLabel(cardDetalhes.status),
                                                        tipo: "comentario",
                                                        destaque_vermelho: false,
                                                        comentario: novoComentarioCard.trim(),
                                                        created_by: autor.id,
                                                        autor_nome: autor.nome
                                                    });

                                                if (commentError) {
                                                    mostrarAviso(commentError.message || "Erro ao salvar comentário.");
                                                    return;
                                                }

                                                await renovarVencimentoNoBanco(cardDetalhes.id);
                                                setNovoComentarioCard("");
                                                const { data } = await supabase
                                                    .from("orcamento_historico_fases")
                                                    .select("*")
                                                    .eq("orcamento_id", cardDetalhes.id)
                                                    .order("created_at", { ascending: false });
                                                setHistoricoCard(data || []);
                                                await carregarListaOrcamentos();
                                                mostrarAviso("Comentário salvo com sucesso!", "sucesso");
                                            }}
                                        >
                                            Enviar
                                        </button>


                                    </div>

                                    <div className="orcamento-comentarios-lista">
                                        {historicoCard.filter(h => h.comentario).map(item => (
                                            <div
                                                key={item.id}
                                                className={`orcamento-comentario-item ${item.destaque_vermelho ? "orcamento-comentario-revisao" : ""}`}
                                            >
                                                <div className="orcamento-comentario-meta">
                                                    <strong>{item.autor_nome || "Usuário"}</strong>
                                                    <span>
                                                        {item.fase_destino} • {new Date(item.created_at).toLocaleString("pt-BR")}
                                                    </span>
                                                </div><p>{item.comentario}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return (


        <div className={`tabela-orcamento-page ${!podeEditarPlanilha ? "orcamento-somente-leitura" : ""}`}>


                            {avisoPersonalizado && (
                    <div
                        className={`orcamento-toast orcamento-toast-${avisoPersonalizado.tipo}`}
                        role="alert"
                        style={{
                            zIndex: 999999,
                            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.35)"
                        }}
                    >
                        <span>{avisoPersonalizado.mensagem}</span>

                        <button
                            type="button"
                            aria-label="Fechar aviso"
                            onClick={() => setAvisoPersonalizado(null)}
                        >
                            <FiX />
                        </button>
                    </div>
                )}

{confirmacaoPersonalizada && (
    <div className="orcamento-modal-overlay">
        <div
            className="orcamento-modal"
            role="dialog"
            aria-modal="true"
        >
            <h3>Confirmar ação</h3>

            <p>{confirmacaoPersonalizada.mensagem}</p>

            <div className="orcamento-modal-acoes">
                <button
                    type="button"
                    className="orcamento-modal-cancelar"
                    onClick={() => setConfirmacaoPersonalizada(null)}
                >
                    Cancelar
                </button>

                <button
                    type="button"
                    className="orcamento-modal-confirmar"
                    onClick={async () => {
                        const confirmar =
                            confirmacaoPersonalizada.onConfirmar;

                        setConfirmacaoPersonalizada(null);

                        if (confirmar) {
                            await confirmar();
                        }
                    }}
                >
                                        Confirmar
                </button>
            </div>
        </div>
    </div>
)}


            {renderModalFase()}

            {/* =================================================
                TOPO
            ================================================= */}

            <div className="tabela-orcamento-topo">

                {!podeEditarPlanilha && (
    <div
        style={{
            padding: "12px 16px",
            marginBottom: "16px",
            borderRadius: "10px",
            border: "1px solid #e7ded6",
            background: "#fcfaf8",
            color: "#765c4a",
            fontSize: "13px",
            fontWeight: 600
        }}
    >
        Modo de visualização: este orçamento está na fase{" "}
        <strong>{statusLabel(orcamento.status)}</strong>. Para editar itens ou valores, mova o card para{" "}
        <strong>Estruturação da proposta</strong> ou <strong>Revisão da proposta</strong>.
    </div>
)}


                <button
                    type="button"
                    className="orcamento-voltar"
                    onClick={
                        () =>
                            navigate(
                                "/admin/comercial/tabela-orcamento"
                            )
                    }
                >

                    <FiArrowLeft />

                    <span>
                        Orçamentos
                    </span>

                </button>


                <div className="tabela-orcamento-topo-acoes">

                    {podeEditarPlanilha && orcamentoAtualId && (
    <button
        type="button"
        className="orcamento-nova-versao"
        onClick={() => salvarOrcamento({ criarNovaVersao: true })}
        disabled={salvando}
    >
        <FiPlus />
        <span>Nova versão</span>
    </button>
)}

<button
    type="button"
    className="orcamento-nova-versao"
    onClick={gerarPdfOrcamento}
    disabled={
        carregandoBase ||
        salvando ||
        !ambientesCalculados.some(ambiente =>
            ambiente.itens.some(item => item.base_item_id)
        )
    }
>
    <FiDownload />
    <span>Baixar PDF</span>
</button>

{podeEditarPlanilha && (
    <button
        type="button"
        className="orcamento-salvar"
        onClick={() => salvarOrcamento()}
        disabled={salvando}
    >
        <FiSave />
        <span>
            {salvando
                ? "Salvando..."
                : orcamentoAtualId
                    ? `Salvar V${versaoAtual || ""}`
                    : "Salvar orçamento"}
        </span>
    </button>
)}

                   
                </div>

            </div>


            {/* =================================================
                DADOS DO ORÇAMENTO
            ================================================= */}

            <section className="orcamento-dados-card">

                <div className="orcamento-dados-titulo">

                    <span>
                        COMERCIAL
                    </span>

                    <div className="orcamento-titulo-linha">
                        <h1>
                            {orcamentoId
                                ? `Orçamento ${orcamento.nome || ""}`
                                : "Novo orçamento"}
                        </h1>

                        {orcamentoId && versoesOrcamento.length > 0 && (
                            <div className="orcamento-versao-selector">
                                <label htmlFor="orcamento-versao">
                                    Versão
                                </label>
                                <select
                                    id="orcamento-versao"
                                    value={versaoId}
                                    onChange={trocarVersao}
                                    disabled={salvando}
                                >
                                    {versoesOrcamento.map(version => (
                                        <option
                                            key={version.id}
                                            value={version.id}
                                        >
                                            V{version.versao}
                                        </option>
                                    ))}
                                </select>

                                <button
                                    type="button"
                                    className="orcamento-versao-excluir"
                                    onClick={excluirVersao}
                                    disabled={
                                        salvando ||
                                        versoesOrcamento.length <= 1
                                    }
                                    title={
                                        versoesOrcamento.length <= 1
                                            ? "O orçamento precisa manter pelo menos uma versão."
                                            : `Excluir V${versaoAtual || ""}`
                                    }
                                >
                                    <FiTrash2 />
                                </button>
                            </div>
                        )}
                    </div>

                </div>


                <div className="orcamento-form-grid">


                    <div className="orcamento-field">

                        <label>
                            Nome do orçamento
                        </label>

                        <input
                            type="text"
                            placeholder="Ex: ESTRADA TOCANTINS, 595, JARDIM ESTANCIA BRASIL, ATIBAIA - RMV JOICE BRITO"
                            value={
                                orcamento.nome
                            }
                            onChange={
                                event =>
                                    atualizarCampo(
                                        "nome",
                                        event.target.value
                                    )
                            }
                        />

                    </div>


                    <div className="orcamento-field">

                        <label>
                            Cliente
                        </label>

                        <input
                            type="text"
                            placeholder="Nome do cliente"
                            value={
                                orcamento.cliente
                            }
                            onChange={
                                event =>
                                    atualizarCampo(
                                        "cliente",
                                        event.target.value
                                    )
                            }
                        />

                    </div>
<div className="orcamento-field">
    <label>Perfil do cliente</label>

    <select
        value={orcamento.perfil_cliente || ""}
        onChange={event =>
            atualizarCampo("perfil_cliente", event.target.value)
        }
    >
        <option value="">Selecione o perfil</option>
        <option value="Profissional">Profissional</option>
        <option value="Empresa direto">Empresa direto</option>
        <option value="Cliente final com projeto">Cliente final com projeto</option>
        <option value="Cliente final sem projeto">Cliente final sem projeto</option>
    </select>
</div>

<div className="orcamento-field">
    <label>Referência</label>

    <select
        value={orcamento.referencia || ""}
        onChange={event =>
            atualizarCampo("referencia", event.target.value)
        }
    >
        <option value="">Selecione a referência</option>
        <option value="Apartamento">Apartamento</option>
        <option value="Casa">Casa</option>
        <option value="Prédio">Prédio</option>
        <option value="Clínica">Clínica</option>
        <option value="Loja">Loja</option>
        <option value="Escritório">Escritório</option>
        <option value="Centro religioso">Centro religioso</option>
        <option value="Clube">Clube</option>
        <option value="Escola">Escola</option>
    </select>
</div>

<div className="orcamento-field">
    <label>Caminho do cliente</label>

    <select
        value={orcamento.caminho_cliente || ""}
        onChange={event =>
            atualizarCampo("caminho_cliente", event.target.value)
        }
    >
        <option value="">Selecione a origem</option>
        <option value="Instagram">Instagram</option>
        <option value="Facebook">Facebook</option>
        <option value="LinkedIn">LinkedIn</option>
        <option value="Google">Google</option>
        <option value="Cliente da Base">Cliente da Base</option>
        <option value="Indicação">Indicação</option>
        <option value="Network">Network</option>
        <option value="Carteira Alfa">Carteira Alfa</option>
    </select>
</div>

<div className="orcamento-field">
    <label>Temperatura</label>

    <select
        value={orcamento.temperatura || ""}
        onChange={event =>
            atualizarCampo("temperatura", event.target.value)
        }
    >
        <option value="">Selecione a temperatura</option>
        <option value="Fria">Fria</option>
        <option value="Morna">Morna</option>
        <option value="Quente">Quente</option>
    </select>
</div>

<div className="orcamento-field">
    <label>Data de vencimento da proposta</label>

    <input
        type="date"
        value={orcamento.data_vencimento || ""}
        onChange={event =>
            atualizarCampo("data_vencimento", event.target.value)
        }
    />
</div>

<div className="orcamento-field">
    <label>Cidade</label>
    <input
        type="text"
        list="lista-cidades-editor"
        placeholder="Digite ou escolha a cidade..."
        value={orcamento.cidade || ""}
        onChange={event => atualizarCampo("cidade", event.target.value)}
    />
    <datalist id="lista-cidades-editor">
    {sugestoesCidades.map(nome => <option key={nome} value={nome} />)}
</datalist>

</div>

<div className="orcamento-field">
    <label>Bairro</label>
    <input
    type="text"
    list="lista-bairros-editor"
    placeholder="Digite ou escolha o bairro..."
    value={orcamento.bairro || ""}
    onChange={event => {
        const novoBairro = event.target.value;
        atualizarCampo("bairro", novoBairro);
        const cidadeEncontrada = mapaBairroParaCidade.get(normalizeText(novoBairro));
        if (!String(orcamento.cidade || "").trim() && cidadeEncontrada) {
            atualizarCampo("cidade", cidadeEncontrada);
        }
    }}
/>

    <datalist id="lista-bairros-editor">
    {sugestoesBairros.map(nome => <option key={nome} value={nome} />)}
</datalist>

</div>


                    <div className="orcamento-field">
                    

   

    


<div className="orcamento-field">

    <label>
        Vendedor responsável
    </label>

    <select
        value={
            orcamento.vendedor_responsavel_id
        }
        onChange={
            event =>
                atualizarCampo(
                    "vendedor_responsavel_id",
                    event.target.value
                )
        }
        disabled={
            carregandoResponsaveis
        }
    >

        <option value="">
            {
                carregandoResponsaveis
                    ? "Carregando usuários..."
                    : "Selecione o vendedor"
            }
        </option>

        {
            usuariosResponsaveis.map(
                usuario => {

                    const nomeExibicao =
                        usuario.nome ||
                        usuario.username ||
                        usuario.email ||
                        "Usuário";

                    return (

                        <option
                            key={
                                usuario.id
                            }
                            value={
                                usuario.id
                            }
                        >
                            {nomeExibicao}
                        </option>

                    );

                }
            )
        }

    </select>

</div>

    <label>
        Arquiteto / Empresa
    </label>

    <select
        value={
            arquitetoManual
                ? "__manual__"
                : orcamento.arquiteto_empresa
        }
        onChange={
            event => {

                const valor =
                    event.target.value;

                /*
                =========================================
                OUTRO / NÃO CADASTRADO
                =========================================
                */

                if (
                    valor === "__manual__"
                ) {

                    setArquitetoManual(
                        true
                    );

                    atualizarCampo(
                        "arquiteto_empresa",
                        ""
                    );

                    return;

                }

                /*
                =========================================
                PARCEIRO CADASTRADO
                =========================================
                */

                setArquitetoManual(
                    false
                );

                atualizarCampo(
                    "arquiteto_empresa",
                    valor
                );

            }
        }
        disabled={
            carregandoArquitetos
        }
    >

        <option value="">
            {
                carregandoArquitetos
                    ? "Carregando parceiros..."
                    : "Selecione o arquiteto / empresa"
            }
        </option>


        {
            arquitetosParceiros.map(
                usuario => {

                    const nomeExibicao =
                        usuario.nome ||
                        usuario.username ||
                        usuario.email ||
                        "Usuário";

                    return (

                        <option
                            key={
                                usuario.id
                            }
                            value={
                                nomeExibicao
                            }
                        >
                            {nomeExibicao}
                        </option>

                    );

                }
            )
        }


        <option value="__manual__">
            Outro / não cadastrado
        </option>

    </select>


    {
        arquitetoManual && (

            <input
                type="text"
                placeholder="Digite o nome do arquiteto ou empresa"
                value={
                    orcamento.arquiteto_empresa
                }
                onChange={
                    event =>
                        atualizarCampo(
                            "arquiteto_empresa",
                            event.target.value
                        )
                }
                autoFocus
            />

        )
    }

</div>


                                        <div className="orcamento-field">

                        <label>
                            Status (Fase atual)
                        </label>

                                                <select
                            id="orcamento-status-fase"
                            value={statusValue(orcamento.status)}
                            disabled={salvando || atualizandoStatus}
                            onChange={event =>
                                atualizarCampo(
                                    "status",
                                    event.target.value
                                )
                            }
                        >
                            {fasesCompletas.map(fase => (
                                <option key={fase.status} value={fase.status}>
                                    {fase.titulo}
                                </option>
                            ))}
                        </select>


                    </div>



                    <div className="orcamento-field orcamento-field-full">

                        <label>
                            Observações
                        </label>

                        <textarea
                            rows="4"
                            value={
                                orcamento.observacoes
                            }
                            onChange={
                                event =>
                                    atualizarCampo(
                                        "observacoes",
                                        event.target.value
                                    )
                            }
                        />

                    </div>

                </div>

            </section>


            {/* =================================================
                AMBIENTES
            ================================================= */}

            <section className="orcamento-tabela-card">

                <div className="orcamento-tabela-header">

                    <div>

                        <span>
                            AMBIENTES DO ORÇAMENTO
                        </span>

                        <h2>
                            Itens separados por ambiente
                        </h2>

                    </div>


                    <button
                        type="button"
                        className="orcamento-salvar orcamento-adicionar-item"
                        onClick={
                            adicionarAmbiente
                        }
                    >

                        <FiPlus />

                        <span>
                            Adicionar ambiente
                        </span>

                    </button>

                </div>


                {
                    erroBase && (

                        <div className="orcamento-erro-base">
                            {
                                erroBase
                            }
                        </div>

                    )
                }


                {
                    ambientesCalculados.map(
                        (
                            ambiente,
                            ambienteIndex
                        ) => (

                            <div
                                className="orcamento-ambiente"
                                key={
                                    ambiente.id
                                }
                            >


                                {/* =================================================
                                    HEADER DO AMBIENTE
                                ================================================= */}

                                <div className="orcamento-ambiente-header">

                                   <div className="orcamento-ambiente-identidade">

    <span>
        AMBIENTE{" "}
        {
            ambienteIndex +
            1
        }
    </span>

    <input
        type="text"
        value={
            ambiente.nome
        }
        onChange={
            event =>
                atualizarAmbiente(
                    ambiente.id,
                    event.target.value
                )
        }
        placeholder="Nome do ambiente"
    />

    <strong className="orcamento-ambiente-valor-total">
        Valor total do ambiente:{" "}
        {
            money(
                ambiente.itens.reduce(
                    (total, item) => {

                        if (overFinalAplicado) {

                            const dadosItem =
                                dadosOverFinalPorItem[
                                    `${ambiente.id}::${item.id}`
                                ];

                            return total + numberValue(
                                dadosItem?.precoFinalTodos ??
                                item.calculadoValorComRtArredondado
                            );

                        }

                        return total + numberValue(
                            item.calculadoValorComRtArredondado
                        );

                    },
                    0
                )
            )
        }
    </strong>

</div>


                                    <div className="orcamento-ambiente-acoes">

                                        <span className="orcamento-contador-itens">

                                            {
                                                ambiente.itens.length
                                            }

                                            {" "}

                                            {
                                                ambiente.itens.length ===
                                                1
                                                    ? "item"
                                                    : "itens"
                                            }

                                        </span>


                                        <button
                                            type="button"
                                            className="orcamento-excluir-ambiente"
                                            title="Remover ambiente"
                                            disabled={
                                                ambientesCalculados.length <=
                                                1
                                            }
                                            onClick={
                                                () =>
                                                    removerAmbiente(
                                                        ambiente.id
                                                    )
                                            }
                                        >

                                            <FiTrash2 />

                                            <span>
                                                Remover ambiente
                                            </span>

                                        </button>

                                    </div>

                                </div>


{/* =================================================
    BARRA HORIZONTAL SUPERIOR
================================================= */}

<div
    className="orcamento-scroll-superior"
>

    <div
        className="orcamento-scroll-superior-barra"
        onScroll={
            sincronizarScrollSuperiorOrcamento
        }
    >

        <div
            className="orcamento-scroll-superior-conteudo"
        />

    </div>

</div>


{/* =================================================
    TABELA
================================================= */}

<div
    className="orcamento-tabela-wrapper"
    onScroll={
        sincronizarScrollTabelaOrcamento
    }
>

    <table className="orcamento-tabela">

                                        <thead>

                                            <tr>

                                                <th>
                                                    #
                                                </th>

                                                <th>
                                                    Quantidade
                                                </th>

                                                <th>
                                                    Nome do item
                                                </th>

                                                <th>
                                                    Altura
                                                </th>

                                                <th>
                                                    Largura
                                                </th>

                                                <th>
                                                    Profundidade
                                                </th>

                                                <th>
                                                    Item da base
                                                </th>

                                                <th>
                                                    Cor de MDF
                                                </th>

                                                <th>
                                                    Padrão de medição
                                                </th>

                                                <th>
                                                    Cor
                                                </th>

                                                <th>
                                                    Cor complexidade
                                                </th>

                                                <th>
                                                    M²
                                                </th>

                                                <th>
                                                    M² total
                                                </th>

                                                <th>
                                                    Valor do m²
                                                </th>

                                                <th>
                                                    Valor final do m²
                                                </th>

                                                <th>
                                                    Valor unitário
                                                </th>

                                                <th>
                                                    Desconto ou adicional
                                                </th>

                                              <th>
    Valor com desconto ou adicional
</th>

<th>
    Valor mínimo da proposta ALME
</th>

<th>
    Valor para memorial descritivo
</th>

<th>
    Valor de over do analista (%)
</th>

<th>
    Valor com over do analista
</th>

<th>
    Over para o analista
</th>

<th>
    % de RT para o arquiteto
</th>

<th>
    Valor com RT
</th>

<th>
    RT
</th>

<th>
    Valor com RT arredondado
</th>

{Number(versaoAtual) >= 2 && (
    <>
        <th className="orcamento-coluna-over-final">
            Valor + Over final
        </th>

        <th className="orcamento-coluna-preco-final">
            Preço final de todos
        </th>

        <th className="orcamento-coluna-rt-final">
            RT final
        </th>
    </>
)}

<th className="orcamento-coluna-acao">
    Ação
</th>

 </tr>

                                        </thead>


                                        <tbody>


                                            {
                                                ambiente.itens.length ===
                                                0 && (

                                                    <tr className="orcamento-tabela-vazia">

                                                        <td colSpan={
    Number(versaoAtual) >= 2
        ? 31
        : 28
}>

                                                            Nenhum item adicionado neste ambiente.

                                                        </td>

                                                    </tr>

                                                )
                                            }


                                            {
                                                ambiente.itens.map(
                                                    (
                                                        item,
                                                        index
                                                    ) => {

                                                        const valoresDisponiveis =
                                                            obterValoresDisponiveis(
                                                                item
                                                            );

                                                        const valorSelecionado =
                                                            item.cor_complexidade_id
                                                                ? (valoresBase || []).find(
                                                                    valor =>
                                                                        String(
                                                                            valor?.id ?? ""
                                                                        ).trim() ===
                                                                        String(
                                                                            item.cor_complexidade_id ?? ""
                                                                        ).trim()
                                                                )
                                                                : null;

                                                        const valores =
                                                            valorSelecionado &&
                                                            !valoresDisponiveis.some(
                                                                valor =>
                                                                    String(
                                                                        valor?.id ?? ""
                                                                    ).trim() ===
                                                                    String(
                                                                        valorSelecionado.id ?? ""
                                                                    ).trim()
                                                            )
                                                                ? [
                                                                    valorSelecionado,
                                                                    ...valoresDisponiveis
                                                                ]
                                                                : valoresDisponiveis;


                                                        const complementos =
                                                            item.complementos ||
                                                            [];


                                                        const dadosOverFinalItem =
                                                            dadosOverFinalPorItem[
                                                                `${ambiente.id}::${item.id}`
                                                            ];


                                                        return (

                                                            <React.Fragment
                                                                key={
                                                                    item.id
                                                                }
                                                            >


                                                                {/* =================================================
                                                                    LINHA PRINCIPAL
                                                                ================================================= */}

                                                                <tr
                                                                    className={
                                                                        index % 2 ===
                                                                        0
                                                                            ? "orcamento-item-linha zebra-par"
                                                                            : "orcamento-item-linha zebra-impar"
                                                                    }
                                                                >

                                                                    <td>

                                                                        <strong>
                                                                            {
                                                                                index +
                                                                                1
                                                                            }
                                                                        </strong>

                                                                    </td>


                                                                    <td>

                                                                        <input
                                                                            className="orcamento-tabela-input input-number"
                                                                            type="number"
                                                                            min="0"
                                                                            step="0.01"
                                                                            value={
                                                                                item.quantidade
                                                                            }
                                                                            onChange={
                                                                                event =>
                                                                                    atualizarItem(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        "quantidade",
                                                                                        event.target.value
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <input
                                                                            className="orcamento-tabela-input"
                                                                            type="text"
                                                                            value={
                                                                                item.nome_item
                                                                            }
                                                                            placeholder="Nome do item"
                                                                            onChange={
                                                                                event =>
                                                                                    atualizarItem(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        "nome_item",
                                                                                        event.target.value
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <input
                                                                            className="orcamento-tabela-input input-number"
                                                                            type="number"
                                                                            min="0"
                                                                            step="0.01"
                                                                            value={
                                                                                item.altura
                                                                            }
                                                                            placeholder="0,00"
                                                                            onChange={
                                                                                event =>
                                                                                    atualizarItem(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        "altura",
                                                                                        event.target.value
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <input
                                                                            className="orcamento-tabela-input input-number"
                                                                            type="number"
                                                                            min="0"
                                                                            step="0.01"
                                                                            value={
                                                                                item.largura
                                                                            }
                                                                            placeholder="0,00"
                                                                            onChange={
                                                                                event =>
                                                                                    atualizarItem(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        "largura",
                                                                                        event.target.value
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <input
                                                                            className="orcamento-tabela-input input-number"
                                                                            type="number"
                                                                            min="0"
                                                                            step="0.01"
                                                                            value={
                                                                                item.profundidade
                                                                            }
                                                                            placeholder="0,00"
                                                                            onChange={
                                                                                event =>
                                                                                    atualizarItem(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        "profundidade",
                                                                                        event.target.value
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <CampoBuscaLista
                                                                            value={
                                                                                item.base_item_id
                                                                            }
                                                                            selectedLabel={
                                                                                item.base_item_nome
                                                                            }
                                                                            options={
                                                                                itensBase.map(
                                                                                    base => ({
                                                                                        value:
                                                                                            base.id,
                                                                                        label:
                                                                                            base.nome || ""
                                                                                    })
                                                                                )
                                                                            }
                                                                            listId={
                                                                                `orcamento-itens-base-${ambiente.id}-${item.id}`
                                                                            }
                                                                            placeholder="Buscar item..."
                                                                            onSelect={
                                                                                valor =>
                                                                                    selecionarItemBase(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        valor
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <CampoBuscaLista
                                                                            value={
                                                                                item.mdf_id
                                                                            }
                                                                            selectedLabel={
                                                                                item.mdf_nome
                                                                            }
                                                                            options={
                                                                                mdfs.map(
                                                                                    mdf => ({
                                                                                        value:
                                                                                            mdf.id,
                                                                                        label:
                                                                                            mdf.nome || ""
                                                                                    })
                                                                                )
                                                                            }
                                                                            listId={
                                                                                `orcamento-mdfs-${ambiente.id}-${item.id}`
                                                                            }
                                                                            placeholder="Buscar MDF..."
                                                                            onSelect={
                                                                                valor =>
                                                                                    selecionarMdf(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        valor
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <input
                                                                            className="orcamento-tabela-input orcamento-readonly"
                                                                            type="text"
                                                                            value={
                                                                                item.padrao_medicao
                                                                            }
                                                                            placeholder="Da base"
                                                                            readOnly
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <div className="orcamento-valor-bloqueado">

                                                                            {
                                                                                item.mdf_cor !==
                                                                                ""
                                                                                    ? `Cor ${item.mdf_cor}`
                                                                                    : "—"
                                                                            }

                                                                        </div>

                                                                    </td>


                                                                    <td>

                                                                        <select
                                                                            className="orcamento-tabela-select"
                                                                            value={
                                                                                item.cor_complexidade_id
                                                                            }
                                                                            disabled={
                                                                                !item.base_item_id ||
                                                                                item.mdf_cor ===
                                                                                ""
                                                                            }
                                                                            onChange={
                                                                                event =>
                                                                                    selecionarComplexidade(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        event.target.value
                                                                                    )
                                                                            }
                                                                        >

                                                                            <option value="">
                                                                                Selecione
                                                                            </option>


                                                                            {
                                                                                valores.map(
                                                                                    valor => (

                                                                                        <option
                                                                                            key={
                                                                                                valor.id
                                                                                            }
                                                                                            value={
                                                                                                valor.id
                                                                                            }
                                                                                        >

                                                                                            Cor{" "}
                                                                                            {
                                                                                                valor.cor
                                                                                            }

                                                                                            {" • "}

                                                                                            Complexidade{" "}
                                                                                            {
                                                                                                valor.complexidade
                                                                                            }

                                                                                        </option>

                                                                                    )
                                                                                )
                                                                            }

                                                                        </select>


                                                                        {
                                                                            item.base_item_id &&
                                                                            item.mdf_cor !==
                                                                                "" &&
                                                                            valores.length ===
                                                                                0 && (

                                                                                <small className="orcamento-sem-complexidade">

                                                                                    Nenhuma combinação cadastrada para este item e esta cor.

                                                                                </small>

                                                                            )
                                                                        }

                                                                    </td>


                                                                    <td>

                                                                        <div className="orcamento-resultado">

                                                                            {
                                                                                decimal(
                                                                                    item.calculadoM2,
                                                                                    4
                                                                                )
                                                                            }

                                                                        </div>

                                                                    </td>


                                                                <td>

    <input
        className="orcamento-tabela-input input-number orcamento-input-m2-total"
        type="number"
        min="0"
        step="0.0001"
        value={
            item.m2_total_manual !== null &&
            item.m2_total_manual !== undefined
                ? item.m2_total_manual
                : item.calculadoM2Total
        }
        onChange={
            event =>
                atualizarItem(
                    ambiente.id,
                    item.id,
                    "m2_total_manual",
                    event.target.value === ""
                        ? null
                        : numberValue(
                            event.target.value
                        )
                )
        }
    />

</td>


                                                                    <td>

                                                                        <div className="orcamento-resultado orcamento-resultado-dinheiro">

                                                                            {
                                                                                money(
                                                                                    item.calculadoValorM2
                                                                                )
                                                                            }

                                                                        </div>

                                                                    </td>


                                                                    <td>

                                                                        <div className="orcamento-resultado orcamento-resultado-final-m2">

                                                                            {
                                                                                money(
                                                                                    item.calculadoValorFinalM2
                                                                                )
                                                                            }

                                                                        </div>

                                                                    </td>


                                                                    <td>

                                                                        <div className="orcamento-resultado orcamento-resultado-unitario">

                                                                            {
                                                                                money(
                                                                                    item.calculadoValorUnitario
                                                                                )
                                                                            }

                                                                        </div>

                                                                    </td>


                                                                    <td>

                                                                        <input
                                                                            className="orcamento-tabela-input orcamento-input-ajuste input-number"
                                                                            type="number"
                                                                            step="0.01"
                                                                            value={
                                                                                item.desconto_adicional
                                                                            }
                                                                            placeholder="0,00"
                                                                            onChange={
                                                                                event =>
                                                                                    atualizarItem(
                                                                                        ambiente.id,
                                                                                        item.id,
                                                                                        "desconto_adicional",
                                                                                        event.target.value
                                                                                    )
                                                                            }
                                                                        />

                                                                    </td>


                                                                    <td>

                                                                        <div className="orcamento-resultado orcamento-resultado-total">

                                                                            {
                                                                                money(
                                                                                    item.calculadoValorComDescontoAdicional
                                                                                )
                                                                            }

                                                                        </div>

                                                                    </td>
<td>

   {(() => {

    const chaveMoeda =
        `${ambiente.id}::${item.id}`;

    const valorEfetivo =
        item.valor_minimo_proposta_manual !== null &&
        item.valor_minimo_proposta_manual !== undefined
            ? numberValue(
                item.valor_minimo_proposta_manual
            )
            : numberValue(
                item.calculadoValorMinimoPropostaAlme
            );

    const editando =
        campoMoedaFocado === chaveMoeda;

    return (

        <input
            className="orcamento-tabela-input input-number orcamento-input-proposta-alme"
            type="text"
            inputMode="decimal"
            value={
                editando
                    ? String(
                        valorEfetivo
                    ).replace(
                        ".",
                        ","
                    )
                    : money(
                        valorEfetivo
                    )
            }

            onFocus={
                event => {

                    setCampoMoedaFocado(
                        chaveMoeda
                    );

                    event.target.select();

                }
            }

            onChange={
                event => {

                    const valor =
                        event.target.value;

                    if (
                        valor.trim() === ""
                    ) {

                        atualizarItem(
                            ambiente.id,
                            item.id,
                            "valor_minimo_proposta_manual",
                            null
                        );

                        return;

                    }

                    atualizarItem(
                        ambiente.id,
                        item.id,
                        "valor_minimo_proposta_manual",
                        parseMoneyInput(
                            valor
                        )
                    );

                }
            }

            onBlur={
                () => {

                    setCampoMoedaFocado(
                        ""
                    );

                }
            }
        />

    );

})()}

</td>
{/* =================================================
    VALOR PARA MEMORIAL DESCRITIVO
================================================= */}

<td>

    <div className="orcamento-resultado orcamento-resultado-memorial">

        {
            money(
                item.calculadoValorMemorialDescritivo
            )
        }

    </div>

</td>


{/* =================================================
    OVER DO ANALISTA %
================================================= */}

<td>

    <div className="orcamento-percentual-wrapper">

        <input
            className="orcamento-tabela-input input-number orcamento-input-percentual"
            type="number"
            min="0"
            max="99"
            step="0.01"
            value={
                percentualExibicao(
                    item.over_analista_percentual
                )
            }
            onChange={
                event =>
                    atualizarItem(
                        ambiente.id,
                        item.id,
                        "over_analista_percentual",
                        Math.min(
                            0.99,
                            Math.max(
                                0,
                                numberValue(
                                    event.target.value
                                ) / 100
                            )
                        )
                    )
            }
            placeholder="2,00"
        />

        <span>
            %
        </span>

    </div>

</td>


{/* =================================================
    VALOR COM OVER DO ANALISTA
================================================= */}

<td>

    <div className="orcamento-resultado orcamento-resultado-over">

        {
            money(
                item.calculadoValorComOverAnalista
            )
        }

    </div>

</td>


{/* =================================================
    OVER PARA O ANALISTA
================================================= */}

<td>

    <div className="orcamento-resultado orcamento-resultado-over-valor">

        {
            money(
                item.calculadoOverAnalista
            )
        }

    </div>

</td>


{/* =================================================
    RT %
================================================= */}

<td>

    <div className="orcamento-percentual-wrapper">

        <input
            className="orcamento-tabela-input input-number orcamento-input-percentual"
            type="number"
            min="0"
            max="99"
            step="0.01"
            value={
                percentualExibicao(
                    item.rt_arquiteto_percentual
                )
            }
            onChange={
                event =>
                    atualizarItem(
                        ambiente.id,
                        item.id,
                        "rt_arquiteto_percentual",
                        Math.min(
                            0.99,
                            Math.max(
                                0,
                                numberValue(
                                    event.target.value
                                ) / 100
                            )
                        )
                    )
            }
            placeholder="0,00"
        />

        <span>
            %
        </span>

    </div>

</td>


{/* =================================================
    VALOR COM RT
================================================= */}

<td>

    <div className="orcamento-resultado orcamento-resultado-rt">

        {
            money(
                item.calculadoValorComRt
            )
        }

    </div>

</td>


{/* =================================================
    RT
================================================= */}

<td>

    <div className="orcamento-resultado orcamento-resultado-rt-valor">

        {
            money(
                item.calculadoRt
            )
        }

    </div>

</td>
    <td>
    <div className="orcamento-resultado orcamento-resultado-rt-arredondado">
        {
            money(
                item.calculadoValorComRtArredondado
            )
        }
    </div>
</td>

{Number(versaoAtual) >= 2 && (

    <>

        <td className="orcamento-coluna-over-final">
     <div className="orcamento-resultado orcamento-resultado-over-final">
                 {
                     money(
                         dadosOverFinalItem
                             ? dadosOverFinalItem.valorMaisOverFinal
                             : numberValue(
                                 item.calculadoValorComRt
                             )
                     )
                 }
             </div>
         </td>

         <td className="orcamento-coluna-preco-final">
     <div className="orcamento-resultado orcamento-resultado-preco-final">
                 {
                     money(
                         dadosOverFinalItem
                             ? dadosOverFinalItem.precoFinalTodos
                             : 0
                     )
                 }
             </div>
         </td>

        <td className="orcamento-coluna-rt-final">
     <div className="orcamento-resultado orcamento-resultado-rt-final">
                 {
                     money(
                         dadosOverFinalItem
                             ? dadosOverFinalItem.rtFinal
                             : 0
                     )
                 }
             </div>
         </td>

    </>

)}

<td className="orcamento-coluna-acao">
    <button
        type="button"
        className="orcamento-excluir-item"
        title="Remover item"
        onClick={
            () =>
                removerItem(
                    ambiente.id,
                    item.id
                )
        }
    >
        <FiTrash2 />
    </button>
</td>
                                                                </tr>


                                                                {/* =================================================
                                                                    CAMPOS EXTRAS DE MEDIÇÃO
                                                                ================================================= */}

                                                                {
                                                                    (
                                                                        precisaComprimento(
                                                                            item.padrao_medicao
                                                                        ) ||
                                                                        precisaDiametro(
                                                                            item.padrao_medicao
                                                                        )
                                                                    ) && (

                                                                        <tr className="orcamento-detalhes-linha">

                                                                            <td colSpan={
                                                                                Number(versaoAtual) >= 2
                                                                                    ? 31
                                                                                    : 28
                                                                            }>

                                                                                <div className="orcamento-detalhes">


                                                                                    {
                                                                                        precisaComprimento(
                                                                                            item.padrao_medicao
                                                                                        ) && (

                                                                                            <div className="orcamento-detalhe-campo">

                                                                                                <label>
                                                                                                    Comprimento
                                                                                                </label>

                                                                                                <input
                                                                                                    type="number"
                                                                                                    min="0"
                                                                                                    step="0.01"
                                                                                                    value={
                                                                                                        item.comprimento
                                                                                                    }
                                                                                                    placeholder="0,00 m"
                                                                                                    onChange={
                                                                                                        event =>
                                                                                                            atualizarItem(
                                                                                                                ambiente.id,
                                                                                                                item.id,
                                                                                                                "comprimento",
                                                                                                                event.target.value
                                                                                                            )
                                                                                                    }
                                                                                                />

                                                                                            </div>

                                                                                        )
                                                                                    }


                                                                                    {
                                                                                        precisaDiametro(
                                                                                            item.padrao_medicao
                                                                                        ) && (

                                                                                            <div className="orcamento-detalhe-campo">

                                                                                                <label>
                                                                                                    Diâmetro
                                                                                                </label>

                                                                                                <input
                                                                                                    type="number"
                                                                                                    min="0"
                                                                                                    step="0.01"
                                                                                                    value={
                                                                                                        item.diametro
                                                                                                    }
                                                                                                    placeholder="0,00 m"
                                                                                                    onChange={
                                                                                                        event =>
                                                                                                            atualizarItem(
                                                                                                                ambiente.id,
                                                                                                                item.id,
                                                                                                                "diametro",
                                                                                                                event.target.value
                                                                                                            )
                                                                                                    }
                                                                                                />

                                                                                            </div>

                                                                                        )
                                                                                    }


                                                                                    <div className="orcamento-detalhe-info">

                                                                                        <span>
                                                                                            Padrão de medição
                                                                                        </span>

                                                                                        <strong>
                                                                                            {
                                                                                                item.padrao_medicao ||
                                                                                                "—"
                                                                                            }
                                                                                        </strong>

                                                                                    </div>

                                                                                </div>

                                                                            </td>

                                                                        </tr>

                                                                    )
                                                                }
<tr className="orcamento-extras-linha">
    <td colSpan={Number(versaoAtual) >= 2 ? 31 : 28}>
        <div className="orcamento-extras">
            {/* LED */}
            <div className="orcamento-extra-bloco">


                <label className="orcamento-checkbox-label">

                    <input
                        type="checkbox"
                        checked={
                            Boolean(
                                item.possui_led
                            )
                        }
                        onChange={
                            event =>
                                alternarExtra(
                                    ambiente.id,
                                    item.id,
                                    "possui_led",
                                    "quantidade_led",
                                    event.target.checked
                                )
                        }
                    />

                    <span>
                        Esse item vai LED?
                    </span>

                </label>


                {
                    item.possui_led && (

                        <div className="orcamento-extra-campo">

                            <label>
                                Quantidade de LED
                            </label>

                            <input
                                className="orcamento-tabela-input input-number"
                                type="number"
                                min="1"
                                max={
                                    MAX_LED
                                }
                                step="1"
                                value={
                                    item.quantidade_led || ""
                                }
                                onChange={
                                    event =>
                                        atualizarQuantidadeExtra(
                                            ambiente.id,
                                            item.id,
                                            "quantidade_led",
                                            event.target.value,
                                            MAX_LED
                                        )
                                }
                            />

                            <small>
                                1 a {MAX_LED} unidades • {money(VALOR_POR_LED)} por unidade
                            </small>

                        </div>

                    )
                }


                {
                    item.possui_led && (

                        <div className="orcamento-extra-valor">

                            <span>
                                Adicional LED
                            </span>

                            <strong>
                                {
                                    money(
                                        item.calculadoValorLed
                                    )
                                }
                            </strong>

                        </div>

                    )
                }

            </div>


            {/* METALON */}

            <div className="orcamento-extra-bloco">

                <label className="orcamento-checkbox-label">

                    <input
                        type="checkbox"
                        checked={
                            Boolean(
                                item.possui_metalon
                            )
                        }
                        onChange={
                            event =>
                                alternarExtra(
                                    ambiente.id,
                                    item.id,
                                    "possui_metalon",
                                    "quantidade_metalon",
                                    event.target.checked
                                )
                        }
                    />

                    <span>
                        Esse item vai metalon?
                    </span>

                </label>


                {
                    item.possui_metalon && (

                        <div className="orcamento-extra-campo">

                            <label>
                                Quantidade de metalon
                            </label>

                            <input
                                className="orcamento-tabela-input input-number"
                                type="number"
                                min="1"
                                max={
                                    MAX_METALON
                                }
                                step="1"
                                value={
                                    item.quantidade_metalon || ""
                                }
                                onChange={
                                    event =>
                                        atualizarQuantidadeExtra(
                                            ambiente.id,
                                            item.id,
                                            "quantidade_metalon",
                                            event.target.value,
                                            MAX_METALON
                                        )
                                }
                            />

                            <small>
                                1 a {MAX_METALON} unidades • {money(VALOR_POR_METALON)} por unidade
                            </small>

                        </div>

                    )
                }


                {
                    item.possui_metalon && (

                        <div className="orcamento-extra-valor">

                            <span>
                                Adicional metalon
                            </span>

                            <strong>
                                {
                                    money(
                                        item.calculadoValorMetalon
                                    )
                                }
                            </strong>

                        </div>

                    )
                }

            </div>


            {/* RESUMO */}

            <div className="orcamento-extra-resumo">

                <span>
                    Valor Final com RT
                </span>

                <strong>
                    {
                        money(
                           item.calculadoValorComRtArredondado
                        )
                    }
                </strong>

            </div>

               </div>
    </td>
</tr>

<tr className="orcamento-complementos-toggle-row">

                                                                    <td colSpan="19">

                                                                        <div className="orcamento-complementos-toggle">

                                                                            <label className="orcamento-checkbox-label">

                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={
                                                                                        Boolean(
                                                                                            item.possui_complementos
                                                                                        )
                                                                                    }
                                                                                    onChange={
                                                                                        event =>
                                                                                            alternarComplementos(
                                                                                                ambiente.id,
                                                                                                item.id,
                                                                                                event.target.checked
                                                                                            )
                                                                                    }
                                                                                />

                                                                                <span>
                                                                                    Esse item possui complementos?
                                                                                </span>

                                                                            </label>


                                                                            {
                                                                                item.possui_complementos && (

                                                                                    <span className="orcamento-complementos-contador">

                                                                                        {
                                                                                            complementos.length
                                                                                        }

                                                                                        {" / "}

                                                                                        {
                                                                                            MAX_COMPLEMENTOS
                                                                                        }

                                                                                    </span>

                                                                                )
                                                                            }

                                                                        </div>


                                                                        {
                                                                            item.possui_complementos && (

                                                                                <div className="orcamento-complementos-area">

                                                                                    <div className="orcamento-complementos-header">

                                                                                        <div>

                                                                                            <span>
                                                                                                COMPLEMENTOS
                                                                                            </span>

                                                                                            <strong>
                                                                                                Itens complementares
                                                                                            </strong>

                                                                                        </div>


                                                                                        {
                                                                                            complementos.length <
                                                                                            MAX_COMPLEMENTOS && (

                                                                                                <button
                                                                                                    type="button"
                                                                                                    className="orcamento-adicionar-complemento"
                                                                                                    onClick={
                                                                                                        () =>
                                                                                                            adicionarComplemento(
                                                                                                                ambiente.id,
                                                                                                                item.id
                                                                                                            )
                                                                                                    }
                                                                                                >

                                                                                                    <FiPlus />

                                                                                                    Adicionar complemento

                                                                                                </button>

                                                                                            )
                                                                                        }

                                                                                    </div>


                                                                                    {
                                                                                        complementos.length ===
                                                                                        0 && (

                                                                                            <div className="orcamento-complementos-vazio">

                                                                                                Nenhum complemento adicionado.

                                                                                            </div>

                                                                                        )
                                                                                    }


                                                                                    <div className="orcamento-complementos-lista">

                                                                                        {
                                                                                            complementos.map(
                                                                                                (
                                                                                                    complemento,
                                                                                                    complementoIndex
                                                                                                ) => {

                                                                                                    const valoresComplemento =
    obterValoresComplemento(
        complemento
    );


                                                                                                    return (

                                                                                                        <div
                                                                                                            className="orcamento-complemento-card"
                                                                                                            key={
                                                                                                                complemento.id
                                                                                                            }
                                                                                                        >

                                                                                                            <div className="orcamento-complemento-card-header">

                                                                                                                <div>

                                                                                                                    <span>
                                                                                                                        COMPLEMENTO{" "}
                                                                                                                        {
                                                                                                                            complementoIndex +
                                                                                                                            1
                                                                                                                        }
                                                                                                                    </span>

                                                                                                                    <strong>
                                                                                                                        {
                                                                                                                            complemento.item_nome ||
                                                                                                                            "Novo complemento"
                                                                                                                        }
                                                                                                                    </strong>

                                                                                                                </div>


                                                                                                                <button
                                                                                                                    type="button"
                                                                                                                    className="orcamento-remover-complemento"
                                                                                                                    title="Remover complemento"
                                                                                                                    onClick={
                                                                                                                        () =>
                                                                                                                            removerComplemento(
                                                                                                                                ambiente.id,
                                                                                                                                item.id,
                                                                                                                                complemento.id
                                                                                                                            )
                                                                                                                    }
                                                                                                                >

                                                                                                                    <FiX />

                                                                                                                </button>

                                                                                                            </div>


                                                                                                            <div className="orcamento-complemento-grid">


                                                                                                                <div className="orcamento-complemento-field">

                                                                                                                    <label>
                                                                                                                        Descrição do complemento
                                                                                                                    </label>

                                                                                                                    <CampoBuscaLista
                                                                                                                        value={
                                                                                                                            complemento.item_id
                                                                                                                        }
                                                                                                                        selectedLabel={
                                                                                                                            complemento.item_nome
                                                                                                                        }
                                                                                                                        options={
                                                                                                                            itensComplementares.map(
                                                                                                                                complementoBase => ({
                                                                                                                                    value:
                                                                                                                                        complementoBase.id,
                                                                                                                                    label:
                                                                                                                                        complementoBase.nome || ""
                                                                                                                                })
                                                                                                                            )
                                                                                                                        }
                                                                                                                        listId={
                                                                                                                            `orcamento-complementos-base-${ambiente.id}-${item.id}-${complemento.id}`
                                                                                                                        }
                                                                                                                        placeholder="Buscar complemento..."
                                                                                                                        onSelect={
                                                                                                                            valor =>
                                                                                                                                selecionarItemComplemento(
                                                                                                                                    ambiente.id,
                                                                                                                                    item.id,
                                                                                                                                    complemento.id,
                                                                                                                                    valor
                                                                                                                                )
                                                                                                                        }
                                                                                                                    />

                                                                                                                </div>


                                                                                                                <div className="orcamento-complemento-field">

                                                                                                                    <label>
                                                                                                                        Padrão de medição
                                                                                                                    </label>

                                                                                                                    <input
                                                                                                                        type="text"
                                                                                                                        value={
                                                                                                                            complemento.padrao_medicao
                                                                                                                        }
                                                                                                                        placeholder="Da tabela de itens"
                                                                                                                        readOnly
                                                                                                                    />

                                                                                                                </div>


                                                                                                                <div className="orcamento-complemento-field">

                                                                                                                    <label>
                                                                                                                        Descrição
                                                                                                                    </label>

                                                                                                                    <input
                                                                                                                        type="text"
                                                                                                                        value={
                                                                                                                            complemento.item_descricao
                                                                                                                        }
                                                                                                                        placeholder="Da tabela de itens"
                                                                                                                        readOnly
                                                                                                                    />

                                                                                                                </div>


                                                                                                                <div className="orcamento-complemento-field">

                                                                                                                    <label>
                                                                                                                        Cor complexidade
                                                                                                                    </label>

                                                                                                                    <select
                                                                                                                        value={
                                                                                                                            complemento.cor_complexidade_id
                                                                                                                        }
                                                                                                                        disabled={
    !complemento.item_id
}
                                                                                                                        onChange={
    event =>
        selecionarComplexidadeComplemento(
            ambiente.id,
            item.id,
            complemento.id,
            complemento.item_id,
            event.target.value
        )
}
                                                                                                                    >

                                                                                                                        <option value="">
                                                                                                                            Selecione
                                                                                                                        </option>


                                                                                                                        {
                                                                                                                            valoresComplemento.map(
                                                                                                                                valor => (

                                                                                                                                    <option
                                                                                                                                        key={
                                                                                                                                            valor.id
                                                                                                                                        }
                                                                                                                                        value={
                                                                                                                                            valor.id
                                                                                                                                        }
                                                                                                                                    >

                                                                                                                                        Cor{" "}
                                                                                                                                        {
                                                                                                                                            valor.cor
                                                                                                                                        }

                                                                                                                                        {" • "}

                                                                                                                                        Complexidade{" "}
                                                                                                                                        {
                                                                                                                                            valor.complexidade
                                                                                                                                        }

                                                                                                                                    </option>

                                                                                                                                )
                                                                                                                            )
                                                                                                                        }

                                                                                                                    </select>


                                                                                {
    complemento.item_id &&
    valoresComplemento.length ===
        0 && (

        <small className="orcamento-sem-complexidade complemento">

            Nenhuma combinação de cor e complexidade cadastrada para este complemento.

        </small>

    )
}

                                                                                                                </div>


                                                                                                                <div className="orcamento-complemento-field">

                                                                                                                    <label>
                                                                                                                        Valor m² do complemento
                                                                                                                    </label>

                                                                                                                    <div className="orcamento-complemento-valor">

                                                                                                                        {
                                                                                                                            money(
                                                                                                                                complemento.valor_m2
                                                                                                                            )
                                                                                                                        }

                                                                                                                    </div>

                                                                                                                </div>

                                                                                                            </div>

                                                                                                        </div>

                                                                                                    );

                                                                                                }
                                                                                            )
                                                                                        }

                                                                                    </div>

                                                                                </div>

                                                                            )
                                                                        }

                                                                    </td>

                                                                </tr>

                                                            </React.Fragment>

                                                        );

                                                    }
                                                )
                                            }

                                        </tbody>

                                    </table>

                                </div>


                                {/* =================================================
                                    RODAPÉ
                                ================================================= */}

                                <div className="orcamento-tabela-footer">

                                    <button
                                        type="button"
                                        className="orcamento-adicionar-item-secundario"
                                        onClick={
                                            () =>
                                                adicionarItem(
                                                    ambiente.id
                                                )
                                        }
                                        disabled={
                                            carregandoBase
                                        }
                                    >

                                        <FiPlus />

                                        Adicionar item neste ambiente

                                    </button>

                                </div>

                            </div>

                        )
                    )
                }


                <div className="orcamento-ambientes-footer">

                    <button
                        type="button"
                        className="orcamento-adicionar-item-secundario"
                        onClick={
                            adicionarAmbiente
                        }
                    >

                        <FiPlus />

                        Adicionar outro ambiente

                    </button>


                    <div className="orcamento-contador-itens">

                        {
                            ambientesCalculados.length
                        }

                        {" "}

                        {
                            ambientesCalculados.length ===
                            1
                                ? "ambiente"
                                : "ambientes"
                        }

                        {" • "}

                        {
                            totalItens
                        }

                        {" "}

                        {
                            totalItens ===
                            1
                                ? "item"
                                : "itens"
                        }

                    </div>

                </div>


                {/* =================================================
    MULTIPLICADOR DO ORÇAMENTO
================================================= */}

<section className="orcamento-multiplicador-painel">

    <div className="orcamento-multiplicador-conteudo">

        <div className="orcamento-multiplicador-texto">

            <span>
                MULTIPLICADOR
            </span>

            <strong>
                Ajuste comercial do orçamento
            </strong>

            <small>
                Aplica o multiplicador sobre o valor mínimo
                da proposta ALME de cada item e recalcula
                os valores comerciais seguintes.

                <br />
                Aplique o multiplicador seguindo a seguinte regra: 
 <br />
1 = R$25.000,00 para cima
 <br /> <br />
1.1 = R$17.500 - R$25.000,00
 <br /> <br />
1.2 = R$10.000 - R$17.500,00
 <br /> <br />
1.3 = R$5.000 - R$10.000,00
 <br /> <br />
1.5 = Até R$5.000,00
            </small>

        </div>


        <div className="orcamento-multiplicador-campo">

            <label htmlFor="orcamento-multiplicador">
                Multiplicador
            </label>

            <select
                id="orcamento-multiplicador"
                value={multiplicador}
                onChange={
                    event =>
                        setMultiplicador(
                            Number(event.target.value)
                        )
                }
            >

                <option value="1">
                    1
                </option>

                <option value="1.1">
                    1.1
                </option>

                <option value="1.2">
                    1.2
                </option>

                <option value="1.3">
                    1.3
                </option>

                <option value="1.5">
                    1.5
                </option>

            </select>

        </div>

    </div>

</section>
{/* =================================================
    PAINEL DE TOTAIS
================================================= */}

<section className="orcamento-totais-painel">

    <div className="orcamento-totais-header">

        <div>

            <span>
                RESUMO FINANCEIRO
            </span>

            <h3>
                Totais do orçamento
            </h3>

        </div>

        <div className="orcamento-totais-itens">

            {
                ambientesCalculados.length
            }

            {" "}

            {
                ambientesCalculados.length === 1
                    ? "ambiente"
                    : "ambientes"
            }

            {" • "}

            {
                totalItens
            }

            {" "}

            {
                totalItens === 1
                    ? "item"
                    : "itens"
            }

        </div>

    </div>


    <div className="orcamento-totais-grid">

        {/* VALOR UNITÁRIO */}

        <div className="orcamento-total-card">

            <span>
                Valor unitário
            </span>

            <strong>
                {
                    money(
                        totaisColunas.valorUnitario
                    )
                }
            </strong>

        </div>





        {/* VALOR MÍNIMO ALME */}

        <div className="orcamento-total-card destaque">

            <span>
                Valor mínimo da proposta ALME
            </span>

            <strong>
                {
                    money(
                        totaisColunas.valorMinimoPropostaAlme
                    )
                }
            </strong>

        </div>


        {/* MEMORIAL DESCRITIVO */}

        <div className="orcamento-total-card">

            <span>
                Valor para memorial descritivo
            </span>

            <strong>
                {
                    money(
                        totaisColunas.valorMemorialDescritivo
                    )
                }
            </strong>

        </div>


        {/* VALOR COM OVER */}

        <div className="orcamento-total-card">

            <span>
                Valor com over do analista
            </span>

            <strong>
                {
                    money(
                        totaisColunas.valorComOverAnalista
                    )
                }
            </strong>

        </div>


        {/* OVER ANALISTA */}

        <div className="orcamento-total-card">

            <span>
                Over para o analista
            </span>

            <strong>
                {
                    money(
                        resumoFinanceiroPainel.overParaAnalista
                    )
                }
            </strong>

        </div>


        {/* VALOR COM RT */}

        <div className="orcamento-total-card">

            <span>
                Valor com RT
            </span>

            <strong>
                {
                    money(
                        totaisColunas.valorComRt
                    )
                }
            </strong>

        </div>


        {/* RT */}

        <div className="orcamento-total-card">

            <span>
                RT
            </span>

            <strong>
                {
                    money(
                        resumoFinanceiroPainel.valorRt
                    )
                }
            </strong>

        </div>


        {/* VALOR COM RT ARREDONDADO */}

        <div className="orcamento-total-card destaque-final">

            <span>
                Valor com RT arredondado
            </span>

            <strong>
                {
                    money(
                        totaisColunas.valorComRtArredondado
                    )
                }
            </strong>

        </div>
{/* ================================================
    OVER TOTAL
================================================ */}

{Number(versaoAtual) >= 2 && (

    <div className="orcamento-total-card destaque">

        <span>
            Over total
        </span>

        <strong>
            {
                money(
                    totaisOverFinal.overTotal
                )
            }
        </strong>

    </div>

)}


{/* ================================================
    PREÇO FINAL DE TODOS
================================================ */}

{Number(versaoAtual) >= 2 && (

    <div className="orcamento-total-card destaque-final">

        <span>
            Soma de todos preço final de todos
        </span>

        <strong>
            {
                money(
                    totaisOverFinal.precoFinalTodos
                )
            }
        </strong>

    </div>

)}


{/* ================================================
    RT FINAL
================================================ */}

{Number(versaoAtual) >= 2 && (

    <div className="orcamento-total-card">

        <span>
            Soma de todos RT final
        </span>

        <strong>
            {
                money(
                    totaisOverFinal.rtFinal
                )
            }
        </strong>

    </div>

)}


{/* ================================================
    PERCENTUAL OVER FINAL
================================================ */}

{Number(versaoAtual) >= 2 && (

    <div className="orcamento-total-card">

        <span>
            % a acrescentar no over final pelos itens
        </span>

        <strong>
            {
                percentualExibicao(
                    percentualOverFinal
                ).toFixed(2)
            }%
        </strong>

    </div>

)}


{/* ================================================
    VALOR TOTAL ADICIONADO
================================================ */}

{Number(versaoAtual) >= 2 && (

    <div className="orcamento-total-card">

        <span>
            Valor total adicionado até chegar no valor solicitado
        </span>

        <strong>
            {
                money(
                    totaisOverFinal
                        .valorTotalAdicionado
                )
            }
        </strong>

    </div>

)}
    </div>
{Number(versaoAtual) >= 2 && (

    <section className="orcamento-over-final-painel">

        <div className="orcamento-over-final-conteudo">

            <div className="orcamento-over-final-texto">

                <span>
                    NEGOCIAÇÃO
                </span>

                <strong>
                    Valor final desejado
                </strong>

                <small>
                    Informe o Valor Final Desejado 1 e clique em OK para
                    definir a diluição inicial. Depois disso, a base fica
                    bloqueada; novos itens recebem o mesmo percentual e o
                    Valor Final Desejado 2 acompanha a soma dos preços finais.

                        <br />
    <br />


                    Aplique o multiplicador seguindo a seguinte regra: 
 <br />
    <br />
1 = R$25.000,00 para cima
<br />
1.1 = R$17.500 - R$25.000,00
<br />
1.2 = R$10.000 - R$17.500,00
<br />
1.3 = R$5.000 - R$10.000,00
<br />
1.5 = Até R$5.000,00
                </small>

            </div>


            <div className="orcamento-over-final-campo">

                <label htmlFor="orcamento-valor-final-desejado">
                    {overFinalAplicado
                        ? "Valor Final Desejado 1 (base bloqueada)"
                        : "Valor Final Desejado 1 (base)"}
                </label>

                <div className="orcamento-over-final-controle">

                    <input
                        id="orcamento-valor-final-desejado"
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={overFinalAplicado}
                        value={valorFinalDesejado}
                        onChange={
                            event =>
                                setValorFinalDesejado(
                                    event.target.value
                                )
                        }
                        placeholder="0,00"
                    />
{overFinalAplicado && Number(versaoAtual) >= 2 && (
    <button
        type="button"
        className="orcamento-over-final-ok"
        onClick={liberarAlteracaoValorFinal}
    >
        <FiEdit2 />
        Alterar valor
    </button>
)}
                    {!overFinalAplicado && (
                    <button
                        type="button"
                        className="orcamento-over-final-ok"
                        onClick={() => {

                            const valor =
                                numberValue(
                                    valorFinalDesejado
                                );

                            const minimo =
                                numberValue(
                                    totaisColunas
                                        .valorMinimoPropostaAlme
                                );

                                // Como os preços finais são arredondados em blocos
// de R$ 10,00, o mínimo permitido também precisa
// ser arredondado para cima.
const menorValorFinalPermitido =
    Math.ceil(
        (minimo - 0.000001) / 10
    ) * 10;

                            if (
                                valor <= 0
                            ) {
                                mostrarAviso("Informe o valor final desejado.");
                                return;
                            }

                            if (
                                minimo <= 0
                            ) {
                                mostrarAviso("O valor mínimo da proposta ALME precisa ser maior que zero.");
                                return;
                            }

                            
const valorComRtAtual =
    numberValue(
        valorComRtTotal
    );

if (
    valor < menorValorFinalPermitido
) {
    mostrarAviso(
        `O valor final desejado precisa ser de pelo menos ${money(menorValorFinalPermitido)}, considerando o arredondamento dos itens.`
    );
    return;
}


                            if (
                                Math.abs(
                                    valor % 10
                                ) > 0.001
                            ) {
                                mostrarAviso("Para fechar exatamente a soma dos itens, o valor final desejado deve ser múltiplo de R$ 10,00.");
                                return;
                            }

                            // Calcula a diluição inicial uma única vez e congela
                            // o preço final de cada item já existente.
                            const percentualInicial = valorComRtTotal > 0
                                ? Math.max(0, (valor - valorComRtTotal) / valorComRtTotal)
                                : 0;

                            
const precosIniciais = [];

ambientesCalculados.forEach(ambiente => {
    ambiente.itens.forEach(item => {

        const valorComRt = Math.max(
            0,
            numberValue(item.calculadoValorComRt)
        );

        precosIniciais.push({
    chave: `${ambiente.id}::${item.id}`,
    valorComRt,
    preco: Math.round(
        (
            valorComRt *
            (1 + percentualInicial)
        ) / 10
    ) * 10,
    assinatura:
        `${valorComRt.toFixed(6)}|${percentualInicial.toFixed(8)}`
});


    });
});


                            // Distribui apenas o resíduo de arredondamento da
                            // aplicação inicial. Depois disso, os preços travam.
                            let diferencaInicial = valor - precosIniciais.reduce((soma, item) => soma + item.preco, 0);
                            let passos = Math.round(diferencaInicial / 10);
                            let indiceAjuste = 0;
                            while (passos !== 0 && precosIniciais.length > 0) {
                                const itemAjuste = precosIniciais[indiceAjuste % precosIniciais.length];
                                const passo = passos > 0 ? 10 : -10;
                                if (passo > 0 || itemAjuste.preco >= 10) {
                                    itemAjuste.preco += passo;
                                    passos += passo > 0 ? -1 : 1;
                                }
                                indiceAjuste += 1;
                                if (indiceAjuste > precosIniciais.length * (Math.abs(Math.round(diferencaInicial / 10)) + 1) * 2) break;
                            }

                            const precosPorChave = new Map(precosIniciais.map(item => [item.chave, item.preco]));

                            const valoresRtBasePorChave = new Map(
                                precosIniciais.map(item => [item.chave, item.valorComRt])
                            );

                            const assinaturasPorChave = new Map(
                                precosIniciais.map(item => [item.chave, item.assinatura])
                            );



setAmbientes(atual => atual.map(ambiente => ({
    ...ambiente,
    itens: ambiente.itens.map(item => {
        const chave = `${ambiente.id}::${item.id}`;
        return {
            ...item,
            over_final_novo: false,
            over_final_percentual_base: percentualInicial,
            over_final_preco_final_travado: precosPorChave.get(chave) ?? 0,
            over_final_valor_com_rt_base: valoresRtBasePorChave.get(chave) ?? 0,
            over_final_valor_com_rt_processado: assinaturasPorChave.get(chave) ?? ""
        };
    })
})));



                            setOverFinalAplicado(true);

                        }}
                    >
                        OK
                    </button>
                    )}

                </div>

                {overFinalAplicado && valorFinalDesejado2 !== null && (
                    <div className="orcamento-over-final-resumo">
                        <span>Valor Final Desejado 2 (atualizado)</span>
                        <strong>{money(valorFinalDesejado2)}</strong>
                    </div>
                )}

            </div>

        </div>

        {overFinalAplicado && (

            <div className="orcamento-over-final-resumo">

                <span>
                    Over final aplicado
                </span>

                <strong>
                    {
                        percentualExibicao(
                            percentualOverFinal
                        ).toFixed(2)
                    }%
                </strong>

            </div>

        )}

    </section>

)}
</section>
            </section>

        </div>

    );

}
 