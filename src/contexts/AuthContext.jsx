import {
    createContext,
    useContext,
    useEffect,
    useState,
    useRef
} from "react";

import { supabase } from "../services/supabase";

const AuthContext = createContext({});

export function AuthProvider({ children }) {
    const usuarioIdRef = useRef(null);

    const [user, setUser] = useState(null);
    const [role, setRole] = useState(null);
    const [abasPermitidas, setAbasPermitidas] = useState(null);
    const [loading, setLoading] = useState(true);

    /*
    =====================================================
    CARREGAR USUÁRIO + ROLE + ABAS PERMITIDAS
    =====================================================
    */
    async function carregarUsuario(usuario) {
        if (!usuario) {
            setUser(null);
            setRole(null);
            setAbasPermitidas(null);
            usuarioIdRef.current = null;
            return;
        }

        setUser(usuario);
        usuarioIdRef.current = usuario.id;

        const [roleRes, profileRes] = await Promise.all([
            supabase
                .from("user_roles")
                .select(`
                    role_id,
                    roles (
                        id,
                        nome
                    )
                `)
                .eq("user_id", usuario.id)
                .single(),
            supabase
                .from("profiles")
                .select("abas_permitidas")
                .eq("id", usuario.id)
                .maybeSingle()
        ]);

        if (roleRes.error || !roleRes.data) {
            console.error("AUTH - ERRO AO CARREGAR ROLE:", roleRes.error);
            setRole(null);
            setAbasPermitidas(null);
            return;
        }

        const nomeRole = Array.isArray(roleRes.data.roles)
            ? roleRes.data.roles?.[0]?.nome
            : roleRes.data.roles?.nome;

        const abas = Array.isArray(profileRes.data?.abas_permitidas)
            ? profileRes.data.abas_permitidas
            : null;

        setRole(nomeRole || null);
        setAbasPermitidas(abas);
    }

    useEffect(() => {
        let ativo = true;

        async function iniciar() {
            try {
                setLoading(true);
                const { data: { session } } = await supabase.auth.getSession();

                if (!ativo) return;
                await carregarUsuario(session?.user || null);
            } catch (error) {
                console.error("Erro ao iniciar autenticação:", error);
                if (ativo) {
                    setUser(null);
                    setRole(null);
                    setAbasPermitidas(null);
                }
            } finally {
                if (ativo) {
                    setLoading(false);
                }
            }
        }

        iniciar();

        const { data: listener } = supabase.auth.onAuthStateChange(
            async (event, session) => {
                if (!ativo) return;

                const usuarioAtual = session?.user || null;

                if (!usuarioAtual) {
                    setUser(null);
                    setRole(null);
                    setAbasPermitidas(null);
                    usuarioIdRef.current = null;
                    return;
                }

                if (usuarioIdRef.current === usuarioAtual.id && event !== "SIGNED_IN") {
                    return;
                }

                try {
                    await carregarUsuario(usuarioAtual);
                } catch (err) {
                    console.error("Erro no listener de auth:", err);
                }
            }
        );

        return () => {
            ativo = false;
            if (listener?.subscription) {
                listener.subscription.unsubscribe();
            }
        };
    }, []);

    async function logout() {
        try {
            await supabase.auth.signOut();
        } catch (error) {
            console.error("Erro ao fazer logout:", error);
        } finally {
            setUser(null);
            setRole(null);
            setAbasPermitidas(null);
            usuarioIdRef.current = null;
            setLoading(false);
        }
    }

    return (
        <AuthContext.Provider value={{ user, role, abasPermitidas, loading, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
