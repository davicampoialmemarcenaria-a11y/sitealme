import {
    FiArrowRight,
    FiFileText,
    FiDollarSign
} from "react-icons/fi";

import "./Financeiroproject.scss";

export default function FinanceiroProject() {
    return (
        <section className="financeiro-project-page">

            {/* =================================================
                CABEÇALHO
            ================================================= */}

            <header className="financeiro-project-header">
                <div>
                    <span>ALME PROJECT</span>
                    <h1>Financeiro</h1>
                    <p>
                        Gerencie contratos e acompanhe os formulários de custos
                        do ALME Project.
                    </p>
                </div>
            </header>

            {/* =================================================
                CONTEÚDO
            ================================================= */}

            <section className="financeiro-project-content">

                {/* =================================================
                    CARD CONTRATOS
                ================================================= */}

                <button
                    type="button"
                    className="financeiro-project-card"
                    onClick={() => {}}
                >
                    <div className="financeiro-project-card-icon">
                        <FiFileText />
                    </div>

                    <div className="financeiro-project-card-content">
                        <span>FINANCEIRO</span>
                        <h2>Contratos</h2>
                        <p>
                            Consulte, emita e gerencie os contratos vinculados
                            aos projetos do ALME Project.
                        </p>
                    </div>

                    <div className="financeiro-project-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

                {/* =================================================
                    CARD FORMULÁRIO DE CUSTOS
                ================================================= */}

                <button
                    type="button"
                    className="financeiro-project-card"
                    onClick={() => {}}
                >
                    <div className="financeiro-project-card-icon">
                        <FiDollarSign />
                    </div>

                    <div className="financeiro-project-card-content">
                        <span>FINANCEIRO</span>
                        <h2>Formulário de Custos</h2>
                        <p>
                            Registre e acompanhe os custos e despesas
                            operacionais do ALME Project.
                        </p>
                    </div>

                    <div className="financeiro-project-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

            </section>
        </section>
    );
}
