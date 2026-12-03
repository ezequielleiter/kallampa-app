"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  CloudRainIcon,
  DropIcon,
  FanIcon,
  LightbulbIcon,
  ThermometerSimpleIcon,
  WindIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useStillness } from "@/components/iso/react/live";
import type { ArteLanding } from "./figura/arte";
import { Invernadero, VARIABLES, type Variable } from "./figura/Invernadero";
import { WhatsAppButton } from "./WhatsApp";

const ICONOS: Record<Variable, Icon> = {
  humedad: DropIcon,
  temperatura: ThermometerSimpleIcon,
  co2: WindIcon,
  extraccion: FanIcon,
  riego: CloudRainIcon,
  luz: LightbulbIcon,
};
/** Recorrido inicial: pasa por cada variable hasta que la persona elige una. */
const RECORRIDO_MS = 3200;

/** Hero: el titular y el invernadero en corte, que se maneja con las seis llaves. */
export function Hero({ arte }: { arte: ArteLanding }) {
  const t = useTranslations("pages.landing.hero");
  const tv = useTranslations("pages.landing.variables");
  const [activo, setActivo] = useState<Variable>("humedad");
  const [tocado, setTocado] = useState(false);
  const quieto = useStillness();

  useEffect(() => {
    if (tocado || quieto) return;
    const id = setInterval(
      () =>
        setActivo(
          (v) => VARIABLES[(VARIABLES.indexOf(v) + 1) % VARIABLES.length],
        ),
      RECORRIDO_MS,
    );
    return () => clearInterval(id);
  }, [tocado, quieto]);

  const elegir = (v: Variable) => {
    setTocado(true);
    setActivo(v);
  };

  return (
    <header
      id="control"
      className="landing-wrap scroll-mt-4 pt-[clamp(24px,4vw,56px)] pb-[clamp(56px,8vw,104px)]"
    >
      <h1 className="l-display landing-rise m-0 text-[clamp(34px,6.1vw,76px)]">
        {t("titulo")}
      </h1>
      {/* En celular: texto, dibujo y llaves; desde lg el dibujo ocupa la columna derecha. */}
      <div className="mt-[clamp(28px,4vw,48px)] grid items-start gap-x-[clamp(24px,4vw,56px)] gap-y-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:grid-rows-[auto_1fr]">
        <div className="landing-rise" style={{ animationDelay: ".1s" }}>
          <p className="m-0 max-w-[40ch] text-[17px] leading-[27px] text-[var(--l-acero)]">
            {t("bajada")}
          </p>
          <WhatsAppButton className="mt-7" />
        </div>
        <div
          className="landing-rise border-t border-[rgb(28_39_51/0.2)] pt-6 max-lg:order-last lg:col-start-1 lg:row-start-2"
          style={{ animationDelay: ".1s" }}
        >
          <div
            role="group"
            aria-label={t("llaves")}
            className="flex flex-wrap gap-2"
          >
            {VARIABLES.map((v) => {
              const Icono = ICONOS[v];
              return (
                <button
                  key={v}
                  type="button"
                  className="l-llave"
                  aria-pressed={activo === v}
                  onClick={() => elegir(v)}
                >
                  <Icono className="size-[18px]" aria-hidden="true" />
                  {tv(`${v}.titulo`)}
                </button>
              );
            })}
          </div>
          <p
            aria-live="polite"
            className="mt-4 mb-0 min-h-[3lh] max-w-[44ch] text-[15.5px] leading-6 tabular-nums"
          >
            <strong className="font-semibold">{tv(`${activo}.titulo`)}.</strong>{" "}
            {tv(`${activo}.regla`)}
          </p>
        </div>

        <div
          className="landing-rise l-hero-figura lg:col-start-2 lg:row-span-2 lg:row-start-1"
          style={{ animationDelay: ".2s" }}
        >
          <div className="rounded-md bg-[var(--l-clara)] px-2 pt-2 shadow-[0_1px_0_rgb(28_39_51/0.18),0_18px_40px_-24px_rgb(28_39_51/0.45)]">
            <Invernadero
              arte={arte}
              activo={activo}
              onElegir={elegir}
              label={t("figuraAria")}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
