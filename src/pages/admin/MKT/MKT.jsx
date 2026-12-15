import {
    FiArrowRight,
    FiFileText,
    FiFolder
} from "react-icons/fi";

import {
    useNavigate
} from "react-router-dom";

import {
    useAuth
} from "../../../contexts/AuthContext";

import "../Financeiro/Financeiro.scss";

export default function Marketing() {
    const navigate = useNavigate();
    const { role, abasPermitidas } = useAuth();

    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId, fallbackPorRole) => {
        if (temConfigCustom) {
            return abasPermitidas.includes(subId);
        }
        return fallbackPorRole;
    };

    const temAcessoMarketing = temConfigCustom
        ? abasPermitidas.includes("admin_marketing")
        : role === "Administrativo Geral";

    if (!temAcessoMarketing) {
        return null;
    }

    function abrirNews() {
        navigate("/admin/news");
    }

    function abrirProjetos() {
        navigate("/admin/projetos");
    }

    return (
        <section className="financeiro-page">
            <header className="financeiro-header">
                <div className="financeiro-header-copy">
                    <span className="financeiro-eyebrow">
                        PAINEL ADMINISTRATIVO
                    </span>

                    <h1>Marketing</h1>

                    <p>
                        Gerencie as notícias, publicações e portfólio de projetos da ALME.
                    </p>
                </div>
            </header>

            <section className="financeiro-content">
                <div className="financeiro-section-heading"></div>

                <div className="financeiro-cards">
                    {podeVerCard("admin_marketing_news", true) && (
                        <button
                            type="button"
                            className="financeiro-card"
                            onClick={abrirNews}
                            aria-label="Abrir News"
                        >
                            <div className="financeiro-card-icon" aria-hidden="true">
                                <FiFileText />
                            </div>

                            <div className="financeiro-card-content">
                                <span>MARKETING</span>
                                <h2>News</h2>
                                <p>
                                    Crie, edite e publique notícias e novidades no site da ALME.
                                </p>
                            </div>

                            <div className="financeiro-card-arrow" aria-hidden="true">
                                <FiArrowRight />
                            </div>
                        </button>
                    )}

                    {podeVerCard("admin_marketing_projetos", true) && (
                        <button
                            type="button"
                            className="financeiro-card"
                            onClick={abrirProjetos}
                            aria-label="Abrir Projetos"
                        >
                            <div className="financeiro-card-icon" aria-hidden="true">
                                <FiFolder />
                            </div>

                            <div className="financeiro-card-content">
                                <span>MARKETING</span>
                                <h2>Projetos</h2>
                                <p>
                                    Organize e atualize os projetos exibidos no portfólio da ALME.
                                </p>
                            </div>

                            <div className="financeiro-card-arrow" aria-hidden="true">
                                <FiArrowRight />
                            </div>
                        </button>
                    )}
                </div>
            </section>
        </section>
    );
}
