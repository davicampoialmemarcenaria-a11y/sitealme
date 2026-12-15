import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../services/supabase";
import toast from "react-hot-toast";
import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import "./Login.scss";

export default function Login() {

    const navigate = useNavigate();

    const [usuario, setUsuario] = useState("");
    const [senha, setSenha] = useState("");
    const [loading, setLoading] = useState(false);
    const [modalAmbienteAberto, setModalAmbienteAberto] = useState(false);

    const [ambientesDisponiveis, setAmbientesDisponiveis] = useState([
        "admin",
        "project",
        "factory"
    ]);

    async function entrar(e) {

        e.preventDefault();

        if (!usuario || !senha) {
            toast.error(
                "Preencha todos os campos."
            );
            return;
        }

        try {

            setLoading(true);

            // =================================================
            // 1. BUSCA O E-MAIL ATRAVÉS DO NOME DE USUÁRIO
            // =================================================

            const {
                data: emailEncontrado,
                error: usernameError
            } = await supabase.rpc(
                "get_email_by_username",
                {
                    p_username: usuario.trim()
                }
            );

            if (usernameError) {

                console.error(usernameError);

                toast.error(
                    "Erro ao verificar o usuário."
                );

                return;
            }

            if (!emailEncontrado) {

                toast.error(
                    "Usuário ou senha incorretos."
                );

                return;
            }


            // =================================================
            // 2. LOGIN NO SUPABASE AUTH
            // =================================================

            const {
                data,
                error
            } = await supabase.auth.signInWithPassword({
                email: emailEncontrado,
                password: senha
            });


            if (error) {

                console.error(error);

                toast.error(
                    "Usuário ou senha incorretos."
                );

                return;
            }


            // =================================================
            // 3. USUÁRIO AUTENTICADO
            // =================================================

            const user = data.user;


            // =================================================
            // 4. BUSCA O TIPO DE USUÁRIO
            // =================================================

            const {
                data: perfil,
                error: perfilError
            } = await supabase
                .from("user_roles")
                .select(`
                    roles(
                        nome
                    )
                `)
                .eq(
                    "user_id",
                    user.id
                )
                .single();


            if (perfilError) {

                console.log(perfilError);

                toast.error(
                    "Usuário sem permissão cadastrada."
                );

                return;
            }


            const rolePerfil = Array.isArray(perfil.roles)
                ? perfil.roles[0]
                : perfil.roles;

            const tipo = rolePerfil?.nome;


// =================================================
// 5. LOGIN REALIZADO
// =================================================

toast.success("Login realizado.");

const rolesComEscolha = [
    "Administrativo Geral",
    "producao",
    "comercial",
    "financeiro",
    "Agregado"
];

if (rolesComEscolha.includes(tipo)) {
    const { data: perfilAbas } = await supabase
        .from("profiles")
        .select("abas_permitidas")
        .eq("id", user.id)
        .maybeSingle();

    const abas = perfilAbas?.abas_permitidas;
    const temConfigCustom = Array.isArray(abas);

    const disponiveis = [];

    // 1. ALME MARCENARIA (Admin Padrão)
    if (!temConfigCustom || abas.some(id => id.startsWith("admin_"))) {
        disponiveis.push("admin");
    }

    // 2. ALME PROJECT
    if (!temConfigCustom || abas.some(id => id.startsWith("project_"))) {
        disponiveis.push("project");
    }

    // 3. ALME FACTORY
    if (!temConfigCustom || abas.some(id => id.startsWith("factory_"))) {
        disponiveis.push("factory");
    }

    // Se o usuário só tiver acesso a 1 ambiente, já entra direto nele
    if (disponiveis.length === 1) {
        const destinoUnico =
            disponiveis[0] === "admin"
                ? "/admin"
                : disponiveis[0] === "project"
                    ? "/alme-project"
                    : "/alme-factory";

        setTimeout(() => navigate(destinoUnico), 500);
        return;
    }

    // Se por acaso nenhum checkbox estiver marcado, vai para /admin como padrão
    setAmbientesDisponiveis(
        disponiveis.length > 0 ? disponiveis : ["admin"]
    );
    setModalAmbienteAberto(true);
    return;
}

setTimeout(() => {
    switch (tipo) {
        case "homologado":
            navigate("/homologados");
            break;

        case "parceiro":
            navigate("/parceiros");
            break;

        default:
            navigate("/");
    }
}, 700);



        } catch (err) {

            console.error(err);

            toast.error(
                "Erro ao conectar com o servidor."
            );

        } finally {

            setLoading(false);

        }

    }


    return (
        <>

            <section className="login">

                <Navbar />

                <div className="login__background"></div>


                <div className="login__card">

                    <h1>
                        LOGIN
                    </h1>


                    <form onSubmit={entrar}>

                        <label htmlFor="usuario">
                            Usuário
                        </label>


                        <input
                            id="usuario"
                            type="text"
                            autoComplete="username"
                            value={usuario}
                            onChange={
                                e => setUsuario(e.target.value)
                            }
                            placeholder="Digite seu usuário"
                        />


                        <label htmlFor="senha">
                            Senha
                        </label>


                        <input
                            id="senha"
                            type="password"
                            autoComplete="current-password"
                            value={senha}
                            onChange={
                                e => setSenha(e.target.value)
                            }
                            placeholder="Digite sua senha"
                        />


                        <button
                            type="submit"
                            disabled={loading}
                        >

                            {
                                loading
                                    ? "ENTRANDO..."
                                    : "ENTRAR"
                            }

                        </button>

                    </form>

                </div>


                <div className="login__title">

                    <h2>
                        Administrativo
                        <br />
                        Homologados
                        <br />
                        Parceiros
                    </h2>

                </div>

            </section>

{modalAmbienteAberto && (
    <div className="login-modal-overlay">
        <div className="login-modal">
            <h2>Escolha o ambiente de trabalho</h2>
            <p>Selecione para qual sistema você deseja ir agora:</p>

            <div className="login-modal__opcoes">
                {ambientesDisponiveis.includes("admin") && (
                    <button
                        type="button"
                        className="login-modal__btn"
                        onClick={() => navigate("/admin")}
                    >
                        <strong>ALME MARCENARIA</strong>
                        <span>Gestão geral e módulos atuais do CRM</span>
                    </button>
                )}

                {ambientesDisponiveis.includes("project") && (
                    <button
                        type="button"
                        className="login-modal__btn"
                        onClick={() => navigate("/alme-project")}
                    >
                        <strong>ALME PROJECT</strong>
                        <span>Ambiente dedicado à gestão de projetos</span>
                    </button>
                )}

                {ambientesDisponiveis.includes("factory") && (
                    <button
                        type="button"
                        className="login-modal__btn"
                        onClick={() => navigate("/alme-factory")}
                    >
                        <strong>ALME FACTORY</strong>
                        <span>Ambiente dedicado à fábrica e produção</span>
                    </button>
                )}
            </div>
        </div>
    </div>
)}



            <Footer />

        </>
    );
}
