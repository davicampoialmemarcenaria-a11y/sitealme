import {
    Outlet,
    NavLink,
    useNavigate,
    useLocation
} from "react-router-dom";

import { useAuth } from "../../../contexts/AuthContext";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

import { supabase } from "../../../services/supabase";
import { useEffect, useState } from "react";
import "./AdminLayout.scss";

export default function AdminLayout() {
    const {
        user,
        role,
        logout
    } = useAuth();

    const navigate = useNavigate();
    const location = useLocation();

    const [menuAberto, setMenuAberto] = useState(false);
    const [sidebarRecuada, setSidebarRecuada] = useState(false);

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
                console.error("Erro ao carregar perfil:", error);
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

    useEffect(() => {
        if (location.pathname !== "/admin" && location.pathname !== "/admin/") return;
        if (!Array.isArray(abasPermitidas)) return;
        if (abasPermitidas.includes("admin_dashboard")) return;

        const mapaRotasAdmin = [
            { id: "admin_comercial", rota: "/admin/comercial" },
            { id: "admin_producao", rota: "/admin/producao" },
            { id: "admin_financeiro", rota: "/admin/financeiro" },
            { id: "admin_marketing", rota: "/admin/MKT" },
            { id: "admin_usuarios", rota: "/admin/usuarios" }
        ];

        const primeiraPermitida = mapaRotasAdmin.find(item => abasPermitidas.includes(item.id));
        if (primeiraPermitida) {
            navigate(primeiraPermitida.rota, { replace: true });
        }
    }, [location.pathname, abasPermitidas, navigate]);

    async function sair() {
        await logout();
        navigate("/login");
    }

    function fecharMenu() {
        setMenuAberto(false);
    }

    const podeVerAba = (abaId, fallbackPorRole) => {
        if (Array.isArray(abasPermitidas)) {
            return abasPermitidas.includes(abaId);
        }
        return fallbackPorRole;
    };

    const nomesRoles = {
        administrativo_geral: "Administrador",
        "Administrativo Geral": "Administrador",
        comercial: "Comercial",
        producao: "Produção",
        financeiro: "Financeiro",
        homologado: "Homologado",
        parceiro: "Parceiro"
    };

    const nomeRole = nomesRoles[role] || "Usuário";

    return (
        <section className={`admin ${sidebarRecuada ? "recuada" : ""}`}>
            <button
                className="menu-mobile"
                onClick={() => setMenuAberto(!menuAberto)}
                aria-label="Abrir menu"
            >
                ☰
            </button>

            {sidebarRecuada && (
                <button
                    type="button"
                    className="admin__expand-floating-btn"
                    onClick={() => setSidebarRecuada(false)}
                    title="Mostrar menu lateral"
                    aria-label="Mostrar menu lateral"
                >
                    <FiChevronRight />
                </button>
            )}

            <aside className={`admin__sidebar ${menuAberto ? "ativo" : ""} ${sidebarRecuada ? "recuada" : ""}`}>
                <div className="admin__top">
                    <div className="admin__logo">
                        <div>
                            <h2>ALME</h2>
                            <span>Painel Administrativo</span>
                        </div>

                        <button
                            type="button"
                            className="admin__collapse-btn"
                            onClick={() => setSidebarRecuada(true)}
                            title="Recuar menu"
                            aria-label="Recuar menu"
                        >
                            <FiChevronLeft />
                        </button>
                    </div>

                    {paineisDisponiveis.length > 1 && (
                        <div style={{ marginTop: "18px" }}>
                            <select
                                value="/admin"
                                onChange={(e) => {
                                    fecharMenu();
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


                    <nav>
                        
                        {/* DASHBOARD */}
                        {podeVerAba("admin_dashboard", role === "Administrativo Geral" || role === "Agregado") && (
                            <NavLink to="/admin" end onClick={fecharMenu}>
                                Dashboard
                            </NavLink>
                        )}

                        {/* COMERCIAL */}
                        {podeVerAba("admin_comercial", role === "Administrativo Geral" || role === "comercial" || role === "Agregado") && (
                            <NavLink to="/admin/comercial" onClick={fecharMenu}>
                                Comercial
                            </NavLink>
                        )}

                        {/* PRODUÇÃO */}
                        {podeVerAba("admin_producao", role === "Administrativo Geral" || role === "producao" || role === "Agregado") && (
                            <NavLink to="/admin/producao" onClick={fecharMenu}>
                                Produção
                            </NavLink>
                        )}

                        {/* FINANCEIRO */}
                        {podeVerAba("admin_financeiro", role === "Administrativo Geral" || role === "financeiro" || role === "Agregado") && (
                            <NavLink to="/admin/financeiro" onClick={fecharMenu}>
                                Financeiro
                            </NavLink>
                        )}

                        {/* MARKETING */}
                        {podeVerAba("admin_marketing", role === "Administrativo Geral") && (
                            <NavLink
                                to="/admin/MKT"
                                onClick={fecharMenu}
                                className={({ isActive }) =>
                                    isActive ||
                                    location.pathname.startsWith("/admin/news") ||
                                    location.pathname.startsWith("/admin/projetos")
                                        ? "active"
                                        : ""
                                }
                            >
                                Marketing
                            </NavLink>
                        )}

                        {/* ADM */}
                        {podeVerAba("admin_usuarios", role === "Administrativo Geral") && (
                            <NavLink to="/admin/usuarios" onClick={fecharMenu}>
                                ADM
                            </NavLink>
                        )}
                    </nav>
                </div>

                <div className="admin__footer">
                    <div className="admin__profile">
                        <div className="admin__profile-avatar">
                            {(nomeUsuario || "U").charAt(0).toUpperCase()}
                        </div>

                        <div className="admin__profile-info">
                            <strong>{nomeUsuario || "Usuário"}</strong>
                            <span>{nomeRole}</span>
                        </div>
                    </div>

                    <button onClick={sair} className="logout">
                        <span>Sair</span>
                    </button>
                </div>
            </aside>

            <main className="admin__content">
                <Outlet />
            </main>
        </section>
    );
}
