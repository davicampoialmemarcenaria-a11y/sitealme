import {
    Outlet,
    NavLink,
    useNavigate,
    useLocation
} from "react-router-dom";

import { useAuth } from "../../../contexts/AuthContext";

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


    /*
    =====================================================
    ESTADOS
    =====================================================
    */

    const [menuAberto, setMenuAberto] = useState(false);

  

    



    const [nomeUsuario, setNomeUsuario] = useState("");


    /*
    =====================================================
    BUSCAR NOME / USERNAME DO PERFIL
    =====================================================
    */

    useEffect(() => {

        async function carregarPerfil() {

            if (!user?.id) {

                setNomeUsuario("");

                return;

            }


            const {
                data,
                error
            } = await supabase

                .from("profiles")

                .select("username, nome, email")

                .eq("id", user.id)

                .maybeSingle();


            if (error) {

                console.error(
                    "Erro ao carregar perfil:",
                    error
                );

                setNomeUsuario(
                    user?.email || "Usuário"
                );

                return;

            }


            /*
            =================================================
            PRIORIDADE:

            1. username
            2. nome
            3. email do perfil
            4. email do Auth
            5. Usuário
            =================================================
            */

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


   
    /*
    =====================================================
    SAIR
    =====================================================
    */

    async function sair() {

        await logout();

        navigate("/login");

    }


    /*
    =====================================================
    FECHAR MENU MOBILE
    =====================================================
    */

    function fecharMenu() {

        setMenuAberto(false);

    }







    /*
    =====================================================
    NOME AMIGÁVEL DA ROLE
    =====================================================
    */

    const nomesRoles = {

        administrativo_geral:
            "Administrador",

        comercial:
            "Comercial",

        producao:
            "Produção",

        financeiro:
            "Financeiro",

        homologado:
            "Homologado",

        parceiro:
            "Parceiro"

    };


    const nomeRole =
        nomesRoles[role] || "Usuário";


    /*
    =====================================================
    RENDER
    =====================================================
    */

    return (

        <section className="admin">


            {/* =================================================
                BOTÃO MENU MOBILE
            ================================================= */}

            <button

                className="menu-mobile"

                onClick={() =>
                    setMenuAberto(!menuAberto)
                }

                aria-label="Abrir menu"

            >

                ☰

            </button>


            {/* =================================================
                SIDEBAR
            ================================================= */}

            <aside

                className={`
                    admin__sidebar
                    ${menuAberto ? "ativo" : ""}
                `}

            >


                {/* =================================================
                    PARTE SUPERIOR
                ================================================= */}

                <div className="admin__top">


                    {/* =================================================
                        LOGO
                    ================================================= */}

                    <div className="admin__logo">

                        <h2>
                            ALME
                        </h2>

                        <span>
                            Painel Administrativo
                        </span>

                    </div>


                    {/* =================================================
                        NAVEGAÇÃO
                    ================================================= */}

                    <nav>


                        {/* ==========================================
                            DASHBOARD
                        ========================================== */}

                        {

                            (
                                role === "Administrativo Geral" ||
                                role === "Agregado"
                            )

                            && (

                                <NavLink

                                    to="/admin"

                                    end

                                    onClick={fecharMenu}

                                >

                                    Dashboard

                                </NavLink>

                            )

                        }


                        {/* ==========================================
                            COMERCIAL
                        ========================================== */}

                        {

                            (

                                role ===
                                    "Administrativo Geral"

                                ||

                                role ===
                                    "comercial"

                                ||

                                role ===
                                    "Agregado"

                            )

                            && (

                                <NavLink

                                    to="/admin/comercial"

                                    onClick={fecharMenu}

                                >

                                    Comercial

                                </NavLink>

                            )

                        }


                        {/* ==========================================
                            PRODUÇÃO
                        ========================================== */}

                        {

                            (

                                role ===
                                    "Administrativo Geral"

                                ||

                                role ===
                                    "producao"

                                ||

                                role ===
                                    "Agregado"

                            )

                            && (

                                <NavLink

                                    to="/admin/producao"

                                    onClick={fecharMenu}

                                >

                                    Produção

                                </NavLink>

                            )

                        }


                                              {/* ==========================================
                            FINANCEIRO
                        ========================================== */}

                        {
                            (
                                role === "Administrativo Geral" ||
                                role === "financeiro" ||
                                role === "Agregado"
                            ) && (
                                <NavLink
                                    to="/admin/financeiro"
                                    onClick={fecharMenu}
                                >
                                    Financeiro
                                </NavLink>
                            )
                        }


                        {/* ==========================================
                            MARKETING
                        ========================================== */}

                        {
                            role === "Administrativo Geral" && (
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
                            )
                        }



                                             {/* ==========================================
                            ADM
                        ========================================== */}

                        {
                            role === "Administrativo Geral" && (
                                <NavLink
                                    to="/admin/usuarios"
                                    onClick={fecharMenu}
                                >
                                        ADM
                                </NavLink>
                            )
                        }

                    </nav>

                </div>

                {/* =================================================
                    PERFIL + SAIR
                ================================================= */}

                <div className="admin__footer">


                    {/* =================================================
                        PERFIL
                    ================================================= */}

                    <div className="admin__profile">


                        <div className="admin__profile-avatar">

                            {

                                (

                                    nomeUsuario ||

                                    "U"

                                )

                                    .charAt(0)

                                    .toUpperCase()

                            }

                        </div>


                        <div className="admin__profile-info">


                            <strong>

                                {

                                    nomeUsuario ||

                                    "Usuário"

                                }

                            </strong>


                            <span>

                                {nomeRole}

                            </span>


                        </div>


                    </div>


                    {/* =================================================
                        BOTÃO SAIR
                    ================================================= */}

                    <button

                        onClick={sair}

                        className="logout"

                    >

                        <span>
                            Sair
                        </span>

                    </button>


                </div>


            </aside>


            {/* =================================================
                CONTEÚDO
            ================================================= */}

            <main className="admin__content">

                <Outlet />

            </main>


        </section>

    );

}
