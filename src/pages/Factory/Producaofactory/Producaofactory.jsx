import {
    FiArrowRight,
    FiLayers,
    FiCalendar,
    FiPackage,
    FiDollarSign
} from "react-icons/fi";

import "./Producaofactory.scss";

export default function ProducaoFactory() {
    return (
        <section className="producao-factory-page">

            {/* =================================================
                CABEÇALHO
            ================================================= */}

            <header className="producao-factory-header">
                <div>
                    <span>ALME FACTORY</span>
                    <h1>Produção</h1>
                    <p>
                        Gerencie a esteira de fabricação, prazos, estoque de
                        materiais e custos operacionais da fábrica.
                    </p>
                </div>
            </header>

            {/* =================================================
                CONTEÚDO
            ================================================= */}

            <section className="producao-factory-content">

                {/* =================================================
                    CARD ESTEIRA DE PRODUÇÃO
                ================================================= */}

                <button
                    type="button"
                    className="producao-factory-card"
                    onClick={() => {}}
                >
                    <div className="producao-factory-card-icon">
                        <FiLayers />
                    </div>

                    <div className="producao-factory-card-content">
                        <span>PRODUÇÃO</span>
                        <h2>Esteira de Produção</h2>
                        <p>
                            Acompanhe o fluxo e as etapas de fabricação dos
                            projetos em andamento.
                        </p>
                    </div>

                    <div className="producao-factory-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

                {/* =================================================
                    CARD CRONOGRAMA
                ================================================= */}

                <button
                    type="button"
                    className="producao-factory-card"
                    onClick={() => {}}
                >
                    <div className="producao-factory-card-icon">
                        <FiCalendar />
                    </div>

                    <div className="producao-factory-card-content">
                        <span>PRODUÇÃO</span>
                        <h2>Cronograma</h2>
                        <p>
                            Consulte prazos, datas de entrega e etapas
                            programadas da fábrica.
                        </p>
                    </div>

                    <div className="producao-factory-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

                {/* =================================================
                    CARD ESTOQUE
                ================================================= */}

                <button
                    type="button"
                    className="producao-factory-card"
                    onClick={() => {}}
                >
                    <div className="producao-factory-card-icon">
                        <FiPackage />
                    </div>

                    <div className="producao-factory-card-content">
                        <span>PRODUÇÃO</span>
                        <h2>Estoque</h2>
                        <p>
                            Controle chapas, ferragens, insumos e saldo de
                            materiais da fábrica.
                        </p>
                    </div>

                    <div className="producao-factory-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

                {/* =================================================
                    CARD FORMULÁRIO DE CUSTO
                ================================================= */}

                <button
                    type="button"
                    className="producao-factory-card"
                    onClick={() => {}}
                >
                    <div className="producao-factory-card-icon">
                        <FiDollarSign />
                    </div>

                    <div className="producao-factory-card-content">
                        <span>PRODUÇÃO</span>
                        <h2>Formulário de Custo</h2>
                        <p>
                            Registre e acompanhe os custos diretos e
                            insumos aplicados na produção.
                        </p>
                    </div>

                    <div className="producao-factory-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

            </section>
        </section>
    );
}
