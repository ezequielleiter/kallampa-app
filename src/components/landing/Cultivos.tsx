import { useTranslations } from "next-intl";
import { useWhatsAppHref } from "./WhatsApp";

const CULTIVOS = ["hongos", "hortalizas", "hidroponia", "plantines"] as const;

/** Seccion "Cultivos": hongos como caso propio y los demas ambientes controlados. */
export function Cultivos() {
  const t = useTranslations("pages.landing.cultivos");
  const wa = useWhatsAppHref();
  return (
    <section id="cultivos" className="landing-wrap scroll-mt-4 pb-[clamp(64px,8vw,104px)]">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-t-2 border-[var(--l-tinta)] pt-8">
        <h2 className="landing-h2 max-w-[14ch]">{t("titulo")}</h2>
        <p className="m-0 max-w-[44ch] text-[16px] leading-[25px] text-[var(--l-acero)]">{t("texto")}</p>
      </div>
      <ul className="m-0 mt-10 grid list-none gap-x-8 gap-y-8 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {CULTIVOS.map((k) => (
          <li key={k}>
            <h3 className="m-0 text-[22px] leading-tight font-bold [font-stretch:112%]">{t(`${k}.titulo`)}</h3>
            {k === "hongos" && (
              <span className="mt-2 inline-block rounded-[3px] bg-[var(--l-senal)] px-1.5 py-px text-[12.5px] font-semibold">{t("propio")}</span>
            )}
            <p className="mt-2 mb-0 text-[15px] leading-[23px] text-[var(--l-acero)]">{t(`${k}.texto`)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-10 mb-0 text-[15.5px]">
        {t("otro")}{" "}
        <a href={wa} className="font-semibold" {...(wa.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}>
          {t("otroLink")}
        </a>
      </p>
    </section>
  );
}
