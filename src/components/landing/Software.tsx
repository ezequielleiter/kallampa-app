"use client";

import { useTranslations } from "next-intl";
import { GreenhousePanel } from "./GreenhousePanel";

/** Seccion "El panel": Kallampa como el panel que viene con la instalacion, en un celular. */
export function Software() {
  const t = useTranslations("pages.landing.panelIncluido");
  return (
    <section id="panel" className="scroll-mt-4 bg-[var(--l-tinta)] text-[#e8ebe8]">
      <div className="landing-wrap grid items-center gap-x-[clamp(32px,6vw,96px)] gap-y-12 py-[clamp(64px,8vw,104px)] md:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h2 className="landing-h2 max-w-[16ch]">{t("titulo")}</h2>
          <p className="mt-5 mb-0 max-w-[44ch] text-[16.5px] leading-[26px] text-[#c3cac5]">{t("texto")}</p>
          <p className="mt-6 mb-0 max-w-[44ch] text-[15px] leading-[24px] text-[#c3cac5]">
            <strong className="font-semibold text-[var(--l-senal)]">{t("hongosTitulo")}</strong> {t("hongosTexto")}
          </p>
          <p className="mt-8 mb-0 text-[13px] text-[#9aa49e]">{t("nota")}</p>
        </div>
        <div className="mx-auto w-[min(100%,360px)] rounded-[40px] bg-[#0e141a] p-3 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)]">
          <div className="overflow-hidden rounded-[30px] bg-bg px-3 pt-8 pb-5 text-text">
            <GreenhousePanel />
          </div>
        </div>
      </div>
    </section>
  );
}
