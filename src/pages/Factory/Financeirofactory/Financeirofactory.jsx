import {
    FiArrowRight,
    FiFileText,
    FiDollarSign
} from "react-icons/fi";

import "./Financeirofactory.scss";

export default function FinanceiroFactory() {
    return (
        <section className="financeiro-factory-page">

            {/* =================================================
                CABEÇALHO
            ================================================= */}

            <header className="financeiro-factory-header">
                <div>
                    <span>ALME FACTORY</span>
                    <h1>Financeiro</h1>
                    <p>
                        Gerencie contratos e acompanhe os formulários de custos
                        da fábrica.
                    </p>
                </div>
            </header>

            {/* =================================================
                CONTEÚDO
            ================================================= */}

            <section className="financeiro-factory-content">

                {/* =================================================
                    CARD CONTRATOS
                ================================================= */}

                <button
                    type="button"
                    className="financeiro-factory-card"
                    onClick={() => {}}
                >
                    <div className="financeiro-factory-card-icon">
                        <FiFileText />
                    </div>

                    <div className="financeiro-factory-card-content">
                        <span>FINANCEIRO</span>
                        <h2>Contratos</h2>
                        <p>
                            Consulte, emita e gerencie os contratos vinculados
                            aos projetos da fábrica.
                        </p>
                    </div>

                    <div className="financeiro-factory-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

                {/* =================================================
                    CARD FORMULÁRIO DE CUSTOS
                ================================================= */}

                <button
                    type="button"
                    className="financeiro-factory-card"
                    onClick={() => {}}
                >
                    <div className="financeiro-factory-card-icon">
                        <FiDollarSign />
                    </div>

                    <div className="financeiro-factory-card-content">
                        <span>FINANCEIRO</span>
                        <h2>Formulário de Custos</h2>
                        <p>
                            Registre e acompanhe os custos e despesas
                            operacionais da fábrica.
                        </p>
                    </div>

                    <div className="financeiro-factory-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

            </section>
        </section>
    );
}
