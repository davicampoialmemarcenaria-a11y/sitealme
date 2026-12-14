import {
    Navigate,
    useLocation
} from "react-router-dom";

import { useAuth } from "../contexts/AuthContext";

function obterAbaDaRota(pathname) {
    const path = pathname.toLowerCase();

    // ALME PROJECT
    if (path === "/alme-project" || path === "/alme-project/") return "project_inicio";
    if (path.startsWith("/alme-project/comercial")) return "project_comercial";
    if (path.startsWith("/alme-project/producao")) return "project_producao";
    if (path.startsWith("/alme-project/financeiro")) return "project_financeiro";

    // ALME FACTORY
    if (path === "/alme-factory" || path === "/alme-factory/") return "factory_inicio";
    if (path.startsWith("/alme-factory/comercial")) return "factory_comercial";
    if (path.startsWith("/alme-factory/producao")) return "factory_producao";
    if (path.startsWith("/alme-factory/financeiro")) return "factory_financeiro";

    // ALME MARCENARIA (ADMIN PADRÃO)
    if (path === "/admin" || path === "/admin/") return "admin_dashboard";

    // Subpáginas do Comercial
    if (
        path.startsWith("/admin/comercial") ||
        path.startsWith("/admin/orcamento") ||
        path.startsWith("/admin/tabela") ||
        path.startsWith("/admin/memorial")
    ) {
        return "admin_comercial";
    }

    // Subpáginas da Produção
    if (
        path.startsWith("/admin/producao") ||
        path.startsWith("/admin/obras") ||
        path.startsWith("/admin/rdo") ||
        path.startsWith("/admin/estoque") ||
        path.startsWith("/admin/cronograma") ||
        path.startsWith("/admin/memorialprod")
    ) {
        return "admin_producao";
    }


    // Subpáginas do Financeiro
    if (
        path.startsWith("/admin/financeiro") ||
        path.startsWith("/admin/contrato") ||
        path.startsWith("/admin/inforfi")
    ) {
        return "admin_financeiro";
    }

    // Subpáginas do Marketing
    if (
        path.startsWith("/admin/mkt") ||
        path.startsWith("/admin/news") ||
        path.startsWith("/admin/projetos")
    ) {
        return "admin_marketing";
    }

    // ADM / Usuários
    if (path.startsWith("/admin/usuarios")) return "admin_usuarios";

    return null;
}


export default function ProtectedRoute({
    children,
    allowedRoles = []
}) {
    const {
        user,
        role,
        abasPermitidas,
        loading
    } = useAuth();

    const location = useLocation();

    if (loading) {
        return (
            <div
                style={{
                    width: "100%",
                    height: "100svh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "18px"
                }}
            >
                Carregando...
            </div>
        );
    }

    if (!user) {
        return (
            <Navigate
                to="/login"
                replace
                state={{
                    from: location.pathname
                }}
            />
        );
    }

    const abaDaRota = obterAbaDaRota(location.pathname);

    let autorizado = false;

    if (Array.isArray(abasPermitidas) && abaDaRota) {
        if (abaDaRota === "admin_dashboard") {
            const temAlgumaAbaAdmin = abasPermitidas.some(id => id.startsWith("admin_"));
            autorizado = abasPermitidas.includes("admin_dashboard") || temAlgumaAbaAdmin;
        } else if (abaDaRota === "project_inicio") {
            const temAlgumaAbaProject = abasPermitidas.some(id => id.startsWith("project_"));
            autorizado = abasPermitidas.includes("project_inicio") || temAlgumaAbaProject;
        } else if (abaDaRota === "factory_inicio") {
            const temAlgumaAbaFactory = abasPermitidas.some(id => id.startsWith("factory_"));
            autorizado = abasPermitidas.includes("factory_inicio") || temAlgumaAbaFactory;
        } else {
            autorizado = abasPermitidas.includes(abaDaRota);
        }
    } else {
        autorizado =
            allowedRoles.length === 0 ||
            allowedRoles.includes(role);
    }


    if (!autorizado) {
        console.warn("Acesso negado:", {
            caminho: location.pathname,
            abaDaRota,
            role,
            abasPermitidas,
            allowedRoles
        });

        return (
            <Navigate
                to="/"
                replace
            />
        );
    }

    return children;
}
