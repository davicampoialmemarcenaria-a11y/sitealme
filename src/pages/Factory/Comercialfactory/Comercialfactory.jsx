import {
    FiArrowRight,
    FiFileText
} from "react-icons/fi";
import { useAuth } from "../../../contexts/AuthContext";
import "./Comercialfactory.scss";

export default function ComercialFactory() {
    const { abasPermitidas } = useAuth();
    const temConfigCustom = Array.isArray(abasPermitidas);

    const podeVerCard = (subId) => {
        if (temConfigCustom) return abasPermitidas.includes(subId);
        return true;
    };

    if (temConfigCustom && !abasPermitidas.includes("factory_comercial")) {
        return null;
    }

    return (
        <section className="comercial-factory-page">
            <header className="comercial-factory-header">
                <div>
                    <span>ALME FACTORY</span>
                    <h1>Comercial</h1>
                    <p>
                        Gerencie os processos comerciais e acompanhe as
                        oportunidades da fábrica.
                    </p>
                </div>
            </header>

            <section className="comercial-factory-content">
                {podeVerCard("factory_comercial_funil") && (
                    <button
                        type="button"
                        className="comercial-factory-card"
                        onClick={() => {}}
                    >
                        <div className="comercial-factory-card-icon">
                            <FiFileText />
                        </div>

                        <div className="comercial-factory-card-content">
                            <span>COMERCIAL</span>
                            <h2>Funil de Vendas</h2>
                            <p>
                                Cadastre, consulte e gerencie os orçamentos
                                comerciais da ALME Factory.
                            </p>
                        </div>

                        <div className="comercial-factory-card-arrow">
                            <FiArrowRight />
                        </div>
                    </button>
                )}
            </section>
        </section>
    );
}
