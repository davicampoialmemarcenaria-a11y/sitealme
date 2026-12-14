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

    useEffect(() => {
        async function carregarPerfil() {
            if (!user?.id) {
                setNomeUsuario("");
                return;
            }

            const { data, error } = await supabase
                .from("profiles")
                .select("username, nome, email")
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
        }

        carregarPerfil();
    }, [user]);

    async function sair() {
        await logout();
        navigate("/login");
    }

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
    <NavLink
        to="/alme-project"
        end
        onClick={() => setMenuAberto(false)}
    >
        Início
    </NavLink>

    <NavLink
        to="/alme-project/comercial"
        onClick={() => setMenuAberto(false)}
    >
        Comercial
    </NavLink>

    <NavLink
        to="/alme-project/producao"
        onClick={() => setMenuAberto(false)}
    >
        Produção
    </NavLink>

    <NavLink
        to="/alme-project/financeiro"
        onClick={() => setMenuAberto(false)}
    >
        Financeiro
    </NavLink>
</nav>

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
