import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { supabase } from "../../../services/supabase";
import { useEffect, useState } from "react";
import "./AlmeProjectLayout.scss";

export default function AlmeProjectLayout() {
    const { user, role, logout } = useAuth();
    const navigate = useNavigate();
    const [menuAberto, setMenuAberto] = useState(false);
    const [nomeUsuario, setNomeUsuario] = useState("");
    const [abasPermitidas, setAbasPermitidas] = useState(null);
        const temConfigCustom = Array.isArray(abasPermitidas);
    const paineisDisponiveis = [
        ...(!temConfigCustom || abasPermitidas.some(id => id.startsWith("admin_"))
            ? [{ value: "/admin", label: "ALME MARCENARIA" }]
            : []),
        ...(!temConfigCustom || abasPermitidas.some(id => id.startsWith("project_"))
            ? [{ value: "/alme-project", label: "ALME PROJECT" }]
            : []),
        ...(!temConfigCustom || abasPermitidas.some(id => id.startsWith("factory_"))
            ? [{ value: "/alme-factory", label: "ALME FACTORY" }]
            : [])
    ];

    useEffect(() => {
        async function carregarPerfil() {
            if (!user?.id) {
                setNomeUsuario("");
                setAbasPermitidas(null);
                return;
            }

            const { data, error } = await supabase
                .from("profiles")
                .select("username, nome, email, abas_permitidas")
                .eq("id", user.id)
                .maybeSingle();

            if (error) {
                setNomeUsuario(user?.email || "Usuário");
                return;
            }

            setNomeUsuario(
                data?.username ||
                data?.nome ||
                data?.email ||
                user?.email ||
                "Usuário"
            );

            setAbasPermitidas(
                Array.isArray(data?.abas_permitidas)
                    ? data.abas_permitidas
                    : null
            );
        }

        carregarPerfil();
    }, [user]);

    async function sair() {
        await logout();
        navigate("/login");
    }

    const podeVerAba = (abaId) => {
        if (Array.isArray(abasPermitidas)) {
            return abasPermitidas.includes(abaId);
        }
        return true;
    };

    const nomesRoles = {
        "Administrativo Geral": "Administrador",
        producao: "Produção",
        financeiro: "Financeiro",
        comercial: "Comercial"
    };

    return (
        <section className="alme-project">
            <header className="alme-project__topbar">
                <div className="alme-project__brand">
                    <h2>ALME PROJECT</h2>
                    <span>Gestão de Projetos</span>
                </div>

                <button
                    type="button"
                    className="alme-project__mobile-btn"
                    onClick={() => setMenuAberto(!menuAberto)}
                >
                    ☰
                </button>

                <nav className={`alme-project__nav ${menuAberto ? "ativo" : ""}`}>
                    {podeVerAba("project_inicio") && (
                        <NavLink
                            to="/alme-project"
                            end
                            onClick={() => setMenuAberto(false)}
                        >
                            Início
                        </NavLink>
                    )}

                    {podeVerAba("project_comercial") && (
                        <NavLink
                            to="/alme-project/comercial"
                            onClick={() => setMenuAberto(false)}
                        >
                            Comercial
                        </NavLink>
                    )}

                    {podeVerAba("project_producao") && (
                        <NavLink
                            to="/alme-project/producao"
                            onClick={() => setMenuAberto(false)}
                        >
                            Produção
                        </NavLink>
                    )}

                    {podeVerAba("project_financeiro") && (
                        <NavLink
                            to="/alme-project/financeiro"
                            onClick={() => setMenuAberto(false)}
                        >
                            Financeiro
                        </NavLink>
                    )}
                </nav>
                    {paineisDisponiveis.length > 1 && (
                        <select
                            value="/alme-project"
                            onChange={(e) => {
                                setMenuAberto(false);
                                navigate(e.target.value);
                            }}
                            aria-label="Trocar ambiente administrativo"
                            style={{
                                height: "36px",
                                padding: "0 10px",
                                borderRadius: "8px",
                                border: "1px solid #d8c7b5",
                                background: "#faf7f2",
                                color: "#4b2108",
                                fontSize: "12px",
                                fontWeight: 700,
                                letterSpacing: "0.04em",
                                cursor: "pointer",
                                outline: "none"
                            }}
                        >
                            {paineisDisponiveis.map((painel) => (
                                <option key={painel.value} value={painel.value}>
                                    {painel.label}
                                </option>
                            ))}
                        </select>
                    )}

                <div className="alme-project__actions">
                    <div className="alme-project__user">
                        <strong>{nomeUsuario || "Usuário"}</strong>
                        <span>{nomesRoles[role] || role || "Usuário"}</span>
                    </div>

                    <button type="button" onClick={sair} className="logout">
                        Sair
                    </button>
                </div>
            </header>

            <main className="alme-project__content">
                <Outlet />
            </main>
        </section>
    );
}
