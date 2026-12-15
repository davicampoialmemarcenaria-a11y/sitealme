import {
    FiArrowRight,
    FiUsers,
    FiDroplet,
    FiFileText,
    FiBookOpen
} from "react-icons/fi";

import {
    useNavigate
} from "react-router-dom";

import {
    useAuth
} from "../../../contexts/AuthContext";

import "./Comercial.scss";

export default function Comercial() {
    const navigate = useNavigate();
    const { role, abasPermitidas } = useAuth();

    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId, fallbackPorRole) => {
        if (temConfigCustom) {
            return abasPermitidas.includes(subId);
        }
        return fallbackPorRole;
    };

    const temAcessoComercial = temConfigCustom
        ? abasPermitidas.includes("admin_comercial")
        : (
            role === "Administrativo Geral" ||
            role === "comercial" ||
            role === "Agregado"
        );

    if (!temAcessoComercial) {
        return null;
    }

    return (
        <section className="comercial-page">
            <header className="comercial-header">
                <div>
                    <span>PAINEL ADMINISTRATIVO</span>
                    <h1>Comercial</h1>
                    <p>
                        Gerencie os processos comerciais e
                        acompanhe as oportunidades da ALME.
                    </p>
                </div>
            </header>

            <section className="comercial-content">
                {podeVerCard("admin_comercial_precos", role !== "Agregado") && (
                    <button
                        type="button"
                        className="comercial-card"
                        onClick={() => navigate("/admin/comercial/tabela-preco")}
                    >
                        <div className="comercial-card-icon">
                            <FiUsers />
                        </div>

                        <div className="comercial-card-content">
                            <span>COMERCIAL</span>
                            <h2>Tabela de preços</h2>
                            <p>
                                Cadastre, consulte, edite e
                                acompanhe os itens da ALME.
                            </p>
                        </div>

                        <div className="comercial-card-arrow">
                            <FiArrowRight />
                        </div>
                    </button>
                )}

                {podeVerCard("admin_comercial_cores", role !== "Agregado") && (
                    <button
                        type="button"
                        className="comercial-card"
                        onClick={() => navigate("/admin/comercial/tabela-cores")}
                    >
                        <div className="comercial-card-icon">
                            <FiDroplet />
                        </div>

                        <div className="comercial-card-content">
                            <span>COMERCIAL</span>
                            <h2>Tabela de cores</h2>
                            <p>
                                Cadastre, consulte e gerencie
                                as opções de cores disponíveis na ALME.
                            </p>
                        </div>

                        <div className="comercial-card-arrow">
                            <FiArrowRight />
                        </div>
                    </button>
                )}

                {podeVerCard("admin_comercial_funil", true) && (
                    <button
                        type="button"
                        className="comercial-card"
                        onClick={() => navigate("/admin/comercial/tabela-orcamento")}
                    >
                        <div className="comercial-card-icon">
                            <FiFileText />
                        </div>

                        <div className="comercial-card-content">
                            <span>COMERCIAL</span>
                            <h2>Funil de Vendas</h2>
                            <p>
                                Cadastre, consulte e gerencie
                                os orçamentos comerciais da ALME.
                            </p>
                        </div>

                        <div className="comercial-card-arrow">
                            <FiArrowRight />
                        </div>
                    </button>
                )}

                {podeVerCard("admin_comercial_memorial", true) && (
                    <button
                        type="button"
                        className="comercial-card"
                        onClick={() => navigate("/admin/comercial/memorial")}
                    >
                        <div className="comercial-card-icon">
                            <FiBookOpen />
                        </div>

                        <div className="comercial-card-content">
                            <span>COMERCIAL</span>
                            <h2>Memorial Descritivo</h2>
                            <p>
                                Crie, consulte e gerencie os memoriais
                                descritivos dos projetos da ALME.
                            </p>
                        </div>

                        <div className="comercial-card-arrow">
                            <FiArrowRight />
                        </div>
                    </button>
                )}
            </section>
        </section>
    );
}
