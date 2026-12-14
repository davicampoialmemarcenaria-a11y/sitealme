import {
    FiArrowRight,
    FiFileText
} from "react-icons/fi";

import "./Comercialproject.scss";

export default function ComercialProject() {
    return (
        <section className="comercial-project-page">

            {/* =================================================
                CABEÇALHO
            ================================================= */}

            <header className="comercial-project-header">
                <div>
                    <span>ALME PROJECT</span>
                    <h1>Comercial</h1>
                    <p>
                        Gerencie os processos comerciais e acompanhe as
                        oportunidades do ALME Project.
                    </p>
                </div>
            </header>

            {/* =================================================
                CONTEÚDO
            ================================================= */}

            <section className="comercial-project-content">

                {/* =================================================
                    CARD FUNIL DE VENDAS
                ================================================= */}

                <button
                    type="button"
                    className="comercial-project-card"
                    onClick={() => {}}
                >
                    <div className="comercial-project-card-icon">
                        <FiFileText />
                    </div>

                    <div className="comercial-project-card-content">
                        <span>COMERCIAL</span>
                        <h2>Funil de Vendas</h2>
                        <p>
                            Cadastre, consulte e gerencie os orçamentos
                            comerciais do ALME Project.
                        </p>
                    </div>

                    <div className="comercial-project-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

            </section>
        </section>
    );
}
