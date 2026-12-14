import {
    FiArrowRight,
    FiLayers
} from "react-icons/fi";

import "./Producaoproject.scss";

export default function ProducaoProject() {
    return (
        <section className="producao-project-page">

            {/* =================================================
                CABEÇALHO
            ================================================= */}

            <header className="producao-project-header">
                <div>
                    <span>ALME PROJECT</span>
                    <h1>Produção</h1>
                    <p>
                        Gerencie a esteira de produção e acompanhe o andamento
                        dos projetos no ALME Project.
                    </p>
                </div>
            </header>

            {/* =================================================
                CONTEÚDO
            ================================================= */}

            <section className="producao-project-content">

                {/* =================================================
                    CARD ESTEIRA DE PRODUÇÃO
                ================================================= */}

                <button
                    type="button"
                    className="producao-project-card"
                    onClick={() => {}}
                >
                    <div className="producao-project-card-icon">
                        <FiLayers />
                    </div>

                    <div className="producao-project-card-content">
                        <span>PRODUÇÃO</span>
                        <h2>Esteira de Produção</h2>
                        <p>
                            Acompanhe o fluxo e as etapas de execução dos
                            projetos em andamento.
                        </p>
                    </div>

                    <div className="producao-project-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

            </section>
        </section>
    );
}
