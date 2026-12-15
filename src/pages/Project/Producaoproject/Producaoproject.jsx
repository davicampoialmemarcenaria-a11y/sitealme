import {
    FiArrowRight,
    FiLayers
} from "react-icons/fi";
import { useAuth } from "../../../contexts/AuthContext";
import "./Producaoproject.scss";

export default function ProducaoProject() {
    const { abasPermitidas } = useAuth();
    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId) => {
        if (temConfigCustom) return abasPermitidas.includes(subId);
        return true;
    };

    if (temConfigCustom && !abasPermitidas.includes("project_producao")) {
        return null;
    }

    return (
        <section className="producao-project-page">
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

            <section className="producao-project-content">
                {podeVerCard("project_producao_esteira") && (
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
                )}
            </section>
        </section>
    );
}
