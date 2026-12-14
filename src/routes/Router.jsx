
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import {
    useAuth
} from "../contexts/AuthContext";


/*
=====================================================
PÁGINAS PÚBLICAS
=====================================================
*/

import Home
    from "../pages/Home/Home";

import Sobre
    from "../pages/Sobre/Sobre";

import Contato
    from "../pages/Contato/Contato";

import Eua
    from "../pages/Eua/Eua";

import Duvidas
    from "../pages/Duvidas/Duvidas";

import Marceneiro
    from "../pages/Marceneiro/Marceneiro";

import Login
    from "../pages/Login/Login";


/*
=====================================================
LAYOUT ADMINISTRATIVO
=====================================================
*/

import AdminLayout
    from "../pages/admin/Layout/AdminLayout";


/*
=====================================================
PÁGINAS ADMINISTRATIVAS
=====================================================
*/

import Dashboard
    from "../pages/admin/Dashboard/Dashboard";

import News
    from "../pages/admin/News/News";

import Projetos
    from "../pages/admin/Projetos/Projetos";

    import Marketing
    from "../pages/admin/MKT/MKT";


import Estoque
    from "../pages/admin/Estoque/Estoque";

import Usuarios
    from "../pages/admin/Usuarios/Usuarios";

import Producao
    from "../pages/admin/Producao/Producao";

import Obras
    from "../pages/admin/Producao/Obras/Obras";

import Comercial
    from "../pages/admin/Comercial/Comercial";

    import Financeiro
    from "../pages/admin/Financeiro/Financeiro";

import ExtratosUni
    from "../pages/admin/Financeiro/ExtratosUni/ExtratosUni";

import Contrato
    from "../pages/admin/Financeiro/Contrato/Contrato";

import FormularioCusto
    from "../pages/admin/Financeiro/Formulariocusto/Formulariocusto";

import TabelaPreco
    from "../pages/admin/Comercial/TabelaPreco/TabelaPreco";

import TabelaCores
    from "../pages/admin/Comercial/TabelaCores/TabelaCores";

import TabelaOrcamento
    from "../pages/admin/Comercial/TabelaOrcamento/TabelaOrcamento";

   import Fluxo
    from "../pages/admin/Producao/Fluxo/Fluxo";
    import Memorial
    from "../pages/admin/Comercial/Memorial/Memorial";

import Memorialprod
    from "../pages/admin/Producao/Memorialprod/Memorialprod";




import AlmeProjectLayout
    from "../pages/admin/Layout/AlmeProjectLayout";

import AlmeFactoryLayout
    from "../pages/admin/Layout/AlmeFactoryLayout";

import AlmeProjectHome
    from "../pages/alme-project/AlmeProjectHome";

import AlmeFactoryHome
    from "../pages/alme-factory/AlmeFactoryHome";

import ComercialProject
    from "../pages/Project/Comercialproject/Comercialproject";

import ProducaoProject
    from "../pages/Project/Producaoproject/Producaoproject";

import FinanceiroProject
    from "../pages/Project/Financeiroproject/Financeiroproject";


    import ComercialFactory
    from "../pages/Factory/Comercialfactory/Comercialfactory";

import ProducaoFactory
    from "../pages/Factory/Producaofactory/Producaofactory";

import FinanceiroFactory
    from "../pages/Factory/Financeirofactory/Financeirofactory";

/*
=====================================================
INFORMAÇÕES FINANCEIRAS DA PRODUÇÃO
=====================================================
*/

import InforFi
    from "../pages/admin/Producao/InforFi/InforFi";



/*
=====================================================
CRONOGRAMAS
=====================================================
*/

import Cronogramas
    from "../pages/admin/Producao/Cronogramas/Cronogramas";


/*
=====================================================
CRONOGRAMA INDIVIDUAL
=====================================================
*/

import Cronograma
    from "../pages/admin/Producao/Cronogramas/Cronograma";


/*
=====================================================
PÁGINAS PÚBLICAS DE NEWS
=====================================================
*/

import Newsu
    from "../pages/Newsu/Newsu";

import NewsPage
    from "../pages/Newsu/NewsPage/NewsPage";


/*
=====================================================
PÁGINAS PÚBLICAS DE PROJETOS
=====================================================
*/

import Projetosu
    from "../pages/Projetosu/Projetosu";

import ProjetosPage
    from "../pages/Projetosu/ProjetosPage/ProjetosPage";


/*
=====================================================
PROTEÇÃO
=====================================================
*/

import ProtectedRoute
    from "../components/ProtectedRoute";


/*
=====================================================
SCROLL
=====================================================
*/

import ScrollToTop
    from "../components/ScrollToTop/ScrollToTop";


/*
=====================================================
INÍCIO DO ADMIN
=====================================================
*/

function AdminInicio() {

    const {
        role
    } = useAuth();


    /*
    =================================================
    ADMINISTRATIVO GERAL
    =================================================
    */

    if (
        role === "Administrativo Geral" ||
        role === "Agregado"
    ) {

        return (
            <Dashboard />
        );

    }


    /*
    =================================================
    COMERCIAL
    =================================================
    */

    if (
        role === "comercial"
    ) {

        return (
            <Navigate
                to="/admin/comercial"
                replace
            />
        );

    }


    /*
    =================================================
    PRODUÇÃO
    =================================================
    */

    if (
        role === "producao"
    ) {

        return (
            <Navigate
                to="/admin/producao"
                replace
            />
        );

    }


    /*
    =================================================
    FINANCEIRO
    =================================================
    */

    if (
        role === "financeiro"
    ) {

        return (
            <Navigate
                to="/admin/financeiro"
                replace
            />
        );

    }


    /*
    =================================================
    ROLE DESCONHECIDA
    =================================================
    */

    return (
        <Navigate
            to="/"
            replace
        />
    );

}


/*
=====================================================
ROUTER
=====================================================
*/

export default function Router() {

    return (

        <BrowserRouter>

            <ScrollToTop />

            <Routes>


                {/* =================================================
                    SITE
                ================================================= */}

                <Route
                    path="/"
                    element={
                        <Home />
                    }
                />

                <Route
                    path="/sobre"
                    element={
                        <Sobre />
                    }
                />

                <Route
                    path="/contato"
                    element={
                        <Contato />
                    }
                />

                <Route
                    path="/eua"
                    element={
                        <Eua />
                    }
                />

                <Route
                    path="/duvidas"
                    element={
                        <Duvidas />
                    }
                />

                <Route
                    path="/marceneiro"
                    element={
                        <Marceneiro />
                    }
                />

                <Route
                    path="/login"
                    element={
                        <Login />
                    }
                />


                {/* =================================================
                    NEWS PÚBLICO
                ================================================= */}

                <Route
                    path="/newsu"
                    element={
                        <Newsu />
                    }
                />

                <Route
                    path="/news/:id"
                    element={
                        <NewsPage />
                    }
                />


                {/* =================================================
                    PROJETOS PÚBLICOS
                ================================================= */}

                <Route
                    path="/projetos"
                    element={
                        <Projetosu />
                    }
                />

                <Route
                    path="/projetos/:id"
                    element={
                        <ProjetosPage />
                    }
                />


                {/* =================================================
                    ADMINISTRATIVO
                ================================================= */}

                <Route
                    path="/admin"
                    element={
                        <ProtectedRoute
                            allowedRoles={[
                                "Administrativo Geral",
                                "comercial",
                                "producao",
                                "financeiro",
                                "Agregado"
                            ]}
                        >
                            <AdminLayout />
                        </ProtectedRoute>
                    }
                >


                    {/* =================================================
                        INÍCIO DO ADMIN
                    ================================================= */}

                    <Route
                        index
                        element={
                            <AdminInicio />
                        }
                    />


                    {/* =================================================
                        COMERCIAL
                    ================================================= */}

                    <Route
                        path="comercial"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "comercial",
                                    "Agregado"
                                ]}
                            >
                                <Comercial />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        TABELA DE PREÇOS

                        URL:
                        /admin/comercial/tabela-preco
                    ================================================= */}

                    <Route
                        path="comercial/tabela-preco"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "comercial"
                                ]}
                            >
                                <TabelaPreco />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        TABELA DE CORES

                        URL:
                        /admin/comercial/tabela-cores
                    ================================================= */}

                    <Route
                        path="comercial/tabela-cores"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "comercial"
                                ]}
                            >
                                <TabelaCores />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        TABELA DE ORÇAMENTO

                        URL:
                        /admin/comercial/tabela-orcamento
                    ================================================= */}

                    <Route
                        path="comercial/tabela-orcamento"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "comercial",
                                    "Agregado"
                                ]}
                            >
                                <TabelaOrcamento />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        PRODUÇÃO
                    ================================================= */}

                    <Route
                        path="producao"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "producao",
                                    "Agregado"
                                ]}
                            >
                                <Producao />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        OBRAS
                    ================================================= */}

                    <Route
                        path="obras"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "producao"
                                ]}
                            >
                                <Obras />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        INFORMAÇÕES FINANCEIRAS DA PRODUÇÃO

                        URL:
                        /admin/producao/inforfi
                    ================================================= */}

                    <Route
                        path="producao/inforfi"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "producao"
                                ]}
                            >
                                <InforFi />
                            </ProtectedRoute>
                        }
                    />

                    {/* Memoriais aprovados para Produção; todos os perfis podem comentar. */}
                    <Route
                        path="producao/memorialprod"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "comercial",
                                    "producao",
                                    "financeiro"
                                ]}
                            >
                                <Memorialprod />
                            </ProtectedRoute>
                        }
                    />


                  
{/* =================================================
    FLUXO DE PRODUÇÃO

    URL:
    /admin/producao/fluxo
================================================= */}

<Route
    path="producao/fluxo"
    element={
        <ProtectedRoute
            allowedRoles={[
                "Administrativo Geral",
                "producao"
            ]}
        >
            <Fluxo />
        </ProtectedRoute>
    }
/>

                    {/* =================================================
                        CRONOGRAMAS
                    ================================================= */}

                    <Route
                        path="cronogramas"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "producao",
                                    "Agregado"
                                ]}
                            >
                                <Cronogramas />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        CRONOGRAMA INDIVIDUAL
                    ================================================= */}

                    <Route
                        path="cronogramas/:cronogramaId/:versaoId"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "producao",
                                    "Agregado"
                                ]}
                            >
                                <Cronograma />
                            </ProtectedRoute>
                        }
                    />


                 {/* =================================================
    FINANCEIRO
    URL: /admin/financeiro
================================================= */}

<Route
    path="financeiro"
    element={
        <ProtectedRoute
            allowedRoles={[
                "Administrativo Geral",
                "financeiro",
                "Agregado"
            ]}
        >
            <Financeiro />
        </ProtectedRoute>
    }
/>

{/* =================================================
    FORMULÁRIO DE CUSTOS
    URL: /admin/financeiro/formulario-custo
================================================= */}
<Route
    path="financeiro/formulario-custo"
    element={
        <ProtectedRoute
            allowedRoles={[
                "Administrativo Geral",
                "financeiro",
                "Agregado"
            ]}
        >
            <FormularioCusto />
        </ProtectedRoute>
    }
/>

{/* =================================================
    EXTRATOS UNIFICADOS
    URL: /admin/financeiro/extratos-uni
================================================= */}

<Route
    path="financeiro/extratos-uni"
    element={
        <ProtectedRoute
            allowedRoles={[
                "Administrativo Geral",
                "financeiro"
            ]}
        >
            <ExtratosUni />
        </ProtectedRoute>
    }
/>

{/* =================================================
    CONTRATOS
    URL: /admin/financeiro/contrato
================================================= */}
<Route
    path="financeiro/contrato"
    element={
        <ProtectedRoute
            allowedRoles={[
                "Administrativo Geral",
                "financeiro",
                "Agregado"
            ]}
        >
            <Contrato />
        </ProtectedRoute>
    }
/>

                    {/* =================================================
                        ESTOQUE
                    ================================================= */}

                    <Route
                        path="estoque"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral",
                                    "financeiro"
                                ]}
                            >
                                <Estoque />
                            </ProtectedRoute>
                        }
                    />

                 {/* =================================================
                     MARKETING
                     URL: /admin/marketing
                 ================================================= */}

                                  <Route
                     path="MKT"
                     element={
                         <ProtectedRoute
                             allowedRoles={[
                                 "Administrativo Geral",
                                 "financeiro"
                             ]}
                         >
                             <Marketing />
                         </ProtectedRoute>
                     }
                 />


                    {/* =================================================
                        NEWS
                    ================================================= */}

                    <Route
                        path="news"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral"
                                ]}
                            >
                                <News />
                            </ProtectedRoute>
                        }
                    />

<Route
    path="comercial/memorial"
    element={
        <ProtectedRoute
            allowedRoles={[
                "Administrativo Geral",
                "comercial",
                "Agregado"
            ]}
        >
            <Memorial />
        </ProtectedRoute>
    }
/>
                    {/* =================================================
                        PROJETOS
                    ================================================= */}

                    <Route
                        path="projetos"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral"
                                ]}
                            >
                                <Projetos />
                            </ProtectedRoute>
                        }
                    />


                    {/* =================================================
                        USUÁRIOS
                    ================================================= */}

                    <Route
                        path="usuarios"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "Administrativo Geral"
                                ]}
                            >
                                <Usuarios />
                            </ProtectedRoute>
                        }
                    />


                </Route>




                {/* =================================================
                    ALME FACTORY (TELA 3)
                ================================================= */}

                <Route
                    path="/alme-factory"
                    element={
                        <ProtectedRoute
                            allowedRoles={[
                                "Administrativo Geral",
                                "comercial",
                                "producao",
                                "financeiro",
                                "Agregado"
                            ]}
                        >
                            <AlmeFactoryLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route
                        index
                        element={
                            <AlmeFactoryHome />
                        }
                    />
                </Route>

                {/* =================================================
                    ALME PROJECT (TELA 2)
                ================================================= */}

                <Route
                    path="/alme-project"
                    element={
                        <ProtectedRoute
                            allowedRoles={[
                                "Administrativo Geral",
                                "comercial",
                                "producao",
                                "financeiro",
                                "Agregado"
                            ]}
                        >
                            <AlmeProjectLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route
                        index
                        element={<AlmeProjectHome />}
                    />

                    <Route
                        path="comercial"
                        element={<ComercialProject />}
                    />

                    <Route
                        path="producao"
                        element={<ProducaoProject />}
                    />

                    <Route
                        path="financeiro"
                        element={<FinanceiroProject />}
                    />
                </Route>

                {/* =================================================
                    ALME FACTORY (TELA 3)
                ================================================= */}

                <Route
                    path="/alme-factory"
                    element={
                        <ProtectedRoute
                            allowedRoles={[
                                "Administrativo Geral",
                                "comercial",
                                "producao",
                                "financeiro",
                                "Agregado"
                            ]}
                        >
                            <AlmeFactoryLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route
                        index
                        element={<AlmeFactoryHome />}
                    />

                    <Route
                        path="comercial"
                        element={<ComercialFactory />}
                    />

                    <Route
                        path="producao"
                        element={<ProducaoFactory />}
                    />

                    <Route
                        path="financeiro"
                        element={<FinanceiroFactory />}
                    />
                </Route>


                {/* =====================================================
                    ROTA NÃO ENCONTRADA
                ===================================================== */}

                <Route
                    path="*"
                    element={
                        <Navigate
                            to="/"
                            replace
                        />
                    }
                />


            </Routes>

        </BrowserRouter>

    );

}

