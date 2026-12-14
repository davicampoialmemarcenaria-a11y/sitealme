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
        <section className="alme-factory">
            <aside className={`alme-factory__sidebar ${menuAberto ? "ativo" : ""}`}>
                <div className="alme-factory__top">
                    <div className="alme-factory__logo">
                        <h2>ALME FACTORY</h2>
                        <span>Operação & Fábrica</span>
                    </div>

                   <nav>
    <NavLink
        to="/alme-factory"
        end
        onClick={() => setMenuAberto(false)}
    >
        Painel da Fábrica
    </NavLink>

    <NavLink
        to="/alme-factory/comercial"
        onClick={() => setMenuAberto(false)}
    >
        Comercial
    </NavLink>

    <NavLink
        to="/alme-factory/producao"
        onClick={() => setMenuAberto(false)}
    >
        Produção
    </NavLink>

    <NavLink
        to="/alme-factory/financeiro"
        onClick={() => setMenuAberto(false)}
    >
        Financeiro
    </NavLink>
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
