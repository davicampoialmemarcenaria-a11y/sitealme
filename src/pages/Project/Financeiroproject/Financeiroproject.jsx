import {
    FiArrowRight,
    FiFileText,
    FiDollarSign
} from "react-icons/fi";
import { useAuth } from "../../../contexts/AuthContext";
import "./Financeiroproject.scss";

export default function FinanceiroProject() {
    const { abasPermitidas } = useAuth();
    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId) => {
        if (temConfigCustom) return abasPermitidas.includes(subId);
        return true;
    };

    if (temConfigCustom && !abasPermitidas.includes("project_financeiro")) {
        return null;
    }

    return (
        <section className="financeiro-project-page">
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

            <section className="financeiro-project-content">
                {podeVerCard("project_financeiro_contratos") && (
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
                )}

                {podeVerCard("project_financeiro_custos") && (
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
                )}
            </section>
        </section>
    );
}
