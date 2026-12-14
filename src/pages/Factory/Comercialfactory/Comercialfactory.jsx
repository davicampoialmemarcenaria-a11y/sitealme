import {
    FiArrowRight,
    FiFileText
} from "react-icons/fi";

import "./Comercialfactory.scss";

export default function ComercialFactory() {
    return (
        <section className="comercial-factory-page">

            {/* =================================================
                CABEÇALHO
            ================================================= */}

            <header className="comercial-factory-header">
                <div>
                    <span>ALME FACTORY</span>
                    <h1>Comercial</h1>
                    <p>
                        Gerencie os processos comerciais e acompanhe as
                        oportunidades da fábrica.
                    </p>
                </div>
            </header>

            {/* =================================================
                CONTEÚDO
            ================================================= */}

            <section className="comercial-factory-content">

                {/* =================================================
                    CARD FUNIL DE VENDAS
                ================================================= */}

                <button
                    type="button"
                    className="comercial-factory-card"
                    onClick={() => {}}
                >
                    <div className="comercial-factory-card-icon">
                        <FiFileText />
                    </div>

                    <div className="comercial-factory-card-content">
                        <span>COMERCIAL</span>
                        <h2>Funil de Vendas</h2>
                        <p>
                            Cadastre, consulte e gerencie os orçamentos
                            comerciais da ALME Factory.
                        </p>
                    </div>

                    <div className="comercial-factory-card-arrow">
                        <FiArrowRight />
                    </div>
                </button>

            </section>
        </section>
    );
}
