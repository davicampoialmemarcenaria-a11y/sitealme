import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { supabase } from "../../../services/supabase";
import { useEffect, useState } from "react";
import "./AlmeFactoryLayout.scss";

export default function AlmeFactoryLayout() {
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
        <section className="alme-factory">
            <aside className={`alme-factory__sidebar ${menuAberto ? "ativo" : ""}`}>
                
                <div className="alme-factory__top">
                                                            {paineisDisponiveis.length > 1 && (
                        <div style={{ marginTop: "14px", marginBottom: "18px" }}>
                            <select
                                value="/alme-factory"
                                onChange={(e) => {
                                    setMenuAberto(false);
                                    navigate(e.target.value);
                                }}
                                aria-label="Trocar ambiente administrativo"
                                style={{
                                    width: "100%",
                                    height: "38px",
                                    padding: "0 10px",
                                    borderRadius: "8px",
                                    border: "1px solid rgba(255, 255, 255, 0.22)",
                                    background: "rgba(255, 255, 255, 0.1)",
                                    color: "#fff",
                                    fontSize: "12px",
                                    fontWeight: 700,
                                    letterSpacing: "0.04em",
                                    cursor: "pointer",
                                    outline: "none"
                                }}
                            >
                                {paineisDisponiveis.map((painel) => (
                                    <option
                                        key={painel.value}
                                        value={painel.value}
                                        style={{ color: "#321505", background: "#fff" }}
                                    >
                                        {painel.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}


                    <div className="alme-factory__logo">
                        <h2>ALME FACTORY</h2>
                        <span>Operação & Fábrica</span>
                    </div>

                    <nav>
                        {podeVerAba("factory_inicio") && (
                            <NavLink
                                to="/alme-factory"
                                end
                                onClick={() => setMenuAberto(false)}
                            >
                                Painel da Fábrica
                            </NavLink>
                        )}

                        {podeVerAba("factory_comercial") && (
                            <NavLink
                                to="/alme-factory/comercial"
                                onClick={() => setMenuAberto(false)}
                            >
                                Comercial
                            </NavLink>
                        )}

                        {podeVerAba("factory_producao") && (
                            <NavLink
                                to="/alme-factory/producao"
                                onClick={() => setMenuAberto(false)}
                            >
                                Produção
                            </NavLink>
                        )}

                        {podeVerAba("factory_financeiro") && (
                            <NavLink
                                to="/alme-factory/financeiro"
                                onClick={() => setMenuAberto(false)}
                            >
                                Financeiro
                            </NavLink>
                        )}
                    </nav>
                </div>

                <div className="alme-factory__footer">
                    <div className="alme-factory__profile">
                        <div className="alme-factory__avatar">
                            {(nomeUsuario || "U").charAt(0).toUpperCase()}
                        </div>

                        <div className="alme-factory__profile-info">
                            <strong>{nomeUsuario || "Usuário"}</strong>
                            <span>{nomesRoles[role] || role || "Usuário"}</span>
                        </div>
                    </div>

                    <button type="button" onClick={sair} className="logout">
                        Sair
                    </button>
                </div>
            </aside>

            <main className="alme-factory__content">
                <button
                    type="button"
                    className="alme-factory__mobile-btn"
                    onClick={() => setMenuAberto(!menuAberto)}
                >
                    ☰ Menu
                </button>
                <Outlet />
            </main>
        </section>
    );
}
