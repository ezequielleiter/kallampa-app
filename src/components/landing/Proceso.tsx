import { useTranslations } from "next-intl";

const PASOS = ["escribis", "visita", "instalacion", "ajuste"] as const;

/** Seccion "Como trabajamos": del primer mensaje al ajuste con el cultivo en marcha. */
export function Proceso() {
  const t = useTranslations("pages.landing.proceso");
  return (
    <section id="como" className="landing-wrap scroll-mt-4 pb-[clamp(64px,8vw,104px)]">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-t-2 border-[var(--l-tinta)] pt-8">
        <h2 className="landing-h2">{t("titulo")}</h2>
        <p className="m-0 max-w-[44ch] text-[16px] leading-[25px] text-[var(--l-acero)]">{t("texto")}</p>
      </div>
      <ol className="m-0 mt-10 grid list-none gap-x-8 gap-y-8 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {PASOS.map((k, i) => (
          <li key={k}>
            <span className="grid size-9 place-items-center rounded-[4px] bg-[var(--l-tinta)] text-[17px] font-bold text-[var(--l-senal)] tabular-nums">
              {i + 1}
            </span>
            <h3 className="m-0 mt-4 text-[20px] leading-tight font-bold [font-stretch:112%]">{t(`${k}.titulo`)}</h3>
            <p className="mt-2 mb-0 text-[15px] leading-[23px] text-[var(--l-acero)]">{t(`${k}.texto`)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
