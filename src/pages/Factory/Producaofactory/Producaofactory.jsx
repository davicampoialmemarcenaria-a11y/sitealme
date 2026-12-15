import {
    FiArrowRight,
    FiLayers,
    FiCalendar,
    FiPackage,
    FiDollarSign
} from "react-icons/fi";
import { useAuth } from "../../../contexts/AuthContext";
import "./Producaofactory.scss";

export default function ProducaoFactory() {
    const { abasPermitidas } = useAuth();
    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId) => {
        if (temConfigCustom) return abasPermitidas.includes(subId);
        return true;
    };

    if (temConfigCustom && !abasPermitidas.includes("factory_producao")) {
        return null;
    }

    return (
        <section className="producao-factory-page">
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

            <section className="producao-factory-content">
                {podeVerCard("factory_producao_esteira") && (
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
                )}

                {podeVerCard("factory_producao_cronograma") && (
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
                )}

                {podeVerCard("factory_producao_estoque") && (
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
                )}

                {podeVerCard("factory_producao_custos") && (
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
                )}
            </section>
        </section>
    );
}
