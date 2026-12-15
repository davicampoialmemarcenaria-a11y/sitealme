import {
    FiArrowRight,
    FiFileText,
    FiDollarSign
} from "react-icons/fi";
import { useAuth } from "../../../contexts/AuthContext";
import "./Financeirofactory.scss";

export default function FinanceiroFactory() {
    const { abasPermitidas } = useAuth();
    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId) => {
        if (temConfigCustom) return abasPermitidas.includes(subId);
        return true;
    };

    if (temConfigCustom && !abasPermitidas.includes("factory_financeiro")) {
        return null;
    }

    return (
        <section className="financeiro-factory-page">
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

            <section className="financeiro-factory-content">
                {podeVerCard("factory_financeiro_contratos") && (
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
                )}

                {podeVerCard("factory_financeiro_custos") && (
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
                )}
            </section>
        </section>
    );
}
