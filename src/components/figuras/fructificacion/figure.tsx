"use client";

import { useTranslations } from "next-intl";
import { Plate } from "@/components/iso/react/draw";
import type { ModeloInvernadero } from "@/lib/invernadero-modelos";
import type { ArteFigura } from "../tipos";
import type { EstadoFigura } from "./model";
import { FructificacionVivo } from "./live";
import "@/components/iso/iso.css";
import "./fructificacion.css";

/** Tacho que fructifica en el invernadero. */
export interface TachoFigura {
  /** Nombre del tipo de hongo del lote (p. ej. "Reishi"). */
  hongo: string;
  codigo: string;
}

export function FiguraInvernadero({ arte, estado, nombre, tachos = [] }: { modelo?: ModeloInvernadero | null; arte: ArteFigura | undefined; estado: EstadoFigura; nombre: string; tachos?: TachoFigura[] }) {
  const t = useTranslations("pages.monitoreo.figura");
  // El registro del servidor solo trae arte para los modelos que tienen figura.
  if (!arte) return null;
  const aparato = (on: boolean | null) => (on === null ? t("sinDato") : on ? t("prendido") : t("apagado"));
  const num = (n: number | null) => (n === null ? t("sinDato") : n.toFixed(1));
  // Sin dato vigente de los aparatos no se anima nada: se dice eso en vez de mostrar guiones.
  const sinNada = estado.humidificador === null && estado.extractor === null;
  const lectura = sinNada
    ? t("sinDatos")
    : t("lectura", { hum: aparato(estado.humidificador), ext: aparato(estado.extractor), temp: num(estado.temperatura), humedad: num(estado.humedad) });
  const enCartel = (on: boolean | null) => (on === null ? t("cartel.sinDato") : aparato(on));
  const carteles = {
    aparatos: {
      humidificador: [t("cartel.humidificador", { estado: enCartel(estado.humidificador) }), estado.aguaBaja && t("cartel.aguaBaja")].filter(Boolean).join("\n"),
      extractor: t("cartel.extractor", { estado: enCartel(estado.extractor) }),
      sensor: estado.sensorFalla
        ? t("cartel.sensorFalla")
        : estado.temperatura === null && estado.humedad === null
          ? `${t("cartel.sensorNombre")} · ${t("cartel.sinDato")}`
          : t("cartel.sensor", { temp: num(estado.temperatura), humedad: num(estado.humedad) }),
    },
    tachos: tachos.map((x) => t("cartel.tacho", { hongo: x.hongo, codigo: x.codigo })),
  };
  const conTachos = tachos.length ? ` · ${t("tachos", { n: tachos.length, hongos: [...new Set(tachos.map((x) => x.hongo))].join(", ") })}` : "";
  return (
    <div className="iso fr-tarjeta">
      <Plate fig={t("fig")} title={nombre} caption={t("pista")} readout={<span aria-live="polite">{lectura}</span>}>
        <FructificacionVivo arte={arte} estado={estado} label={`${nombre}: ${lectura}${conTachos}`} carteles={carteles} zoom={{ acercar: t("zoom.acercar"), alejar: t("zoom.alejar"), restablecer: t("zoom.restablecer") }} />
      </Plate>
    </div>
  );
}
