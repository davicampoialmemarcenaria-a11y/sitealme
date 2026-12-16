import {
    FiArrowRight,
    FiFileText,
    FiUsers
} from "react-icons/fi";
import { useAuth } from "../../../contexts/AuthContext";
import "./Comercialproject.scss";

export default function ComercialProject() {
    const { abasPermitidas } = useAuth();
    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId) => {
        if (temConfigCustom) return abasPermitidas.includes(subId);
        return true;
    };

    if (temConfigCustom && !abasPermitidas.includes("project_comercial")) {
        return null;
    }

    return (
        <section className="comercial-project-page">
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

            <section className="comercial-project-content">
                {podeVerCard("project_comercial_precos") && (
                    <button
                        type="button"
                        className="comercial-project-card"
                        onClick={() => {}}
                    >
                        <div className="comercial-project-card-icon">
                            <FiUsers />
                        </div>

                        <div className="comercial-project-card-content">
                            <span>COMERCIAL</span>
                            <h2>Tabela de Preços</h2>
                            <p>
                                Cadastre, consulte, edite e acompanhe
                                os itens do ALME Project.
                            </p>
                        </div>

                        <div className="comercial-project-card-arrow">
                            <FiArrowRight />
                        </div>
                    </button>
                )}

                {podeVerCard("project_comercial_funil") && (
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
                )}
            </section>
        </section>
    );
}
