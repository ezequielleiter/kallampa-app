"use client";

import { useEffect, useRef } from "react";
import { useInView, useStillness } from "@/components/iso/react/live";
import type { ArteLanding } from "./arte";
import "@/components/iso/iso.css";
import "./figura.css";

export const VARIABLES = ["humedad", "temperatura", "co2", "extraccion", "riego", "luz"] as const;
export type Variable = (typeof VARIABLES)[number];

/** Equipos que actuan por cada variable; el controlador manda en todas. */
const EQUIPOS: Record<Variable, string[]> = {
  humedad: ["humidificador", "sensor"],
  temperatura: ["calefactor", "sensor"],
  co2: ["sensor", "extraccion"],
  extraccion: ["extraccion"],
  riego: ["riego"],
  luz: ["luz"],
};
const VARIABLE_DE: Record<string, Variable> = {
  humidificador: "humedad",
  calefactor: "temperatura",
  sensor: "co2",
  extraccion: "extraccion",
  riego: "riego",
  luz: "luz",
};

const PASO = (Math.PI * 2) / 5;
const VUELTAS = 1.4;

/**
 * Invernadero en corte de la landing. Enciende los equipos de la variable activa
 * (atributo data-activo, el color lo pone figura.css) y hace girar la turbina.
 */
export function Invernadero({ arte, activo, onElegir, label }: { arte: ArteLanding; activo: Variable; onElegir: (v: Variable) => void; label: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const atras = useRef<SVGSVGElement>(null);
  const enPantalla = useInView(stage);
  const quieto = useStillness();
  const girando = EQUIPOS[activo].includes("extraccion");

  useEffect(() => {
    const prendidos = new Set([...EQUIPOS[activo], "controlador"]);
    stage.current?.querySelectorAll<SVGGElement>("[data-equipo],[data-fx]").forEach((g) => {
      g.toggleAttribute("data-activo", prendidos.has(g.dataset.equipo ?? g.dataset.fx ?? ""));
    });
  }, [activo]);

  // Rotor de la turbina: arranca y frena con un seguimiento exponencial.
  useEffect(() => {
    const rotor = atras.current?.querySelector<SVGPathElement>("[data-rotor]");
    if (!rotor || quieto || !enPantalla) return;
    let frame = 0;
    let ultimo = 0;
    let vueltas = 0;
    let angulo = 0;
    const tick = (ahora: number) => {
      const dt = ultimo ? Math.min((ahora - ultimo) / 1000, 1 / 30) : 1 / 60;
      ultimo = ahora;
      const meta = girando ? VUELTAS : 0;
      vueltas += (meta - vueltas) * (1 - Math.exp(-dt / (meta ? 0.8 : 2.5)));
      angulo += vueltas * Math.PI * 2 * dt;
      const i = Math.floor(((((angulo % PASO) + PASO) % PASO) / PASO) * arte.rotor.length) % arte.rotor.length;
      rotor.setAttribute("d", arte.rotor[i]);
      frame = meta || vueltas > 0.005 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [girando, quieto, enPantalla, arte.rotor]);

  const elegir = (e: React.MouseEvent) => {
    const equipo = (e.target as Element).closest<SVGElement>("[data-equipo]")?.dataset.equipo;
    const v = equipo && VARIABLE_DE[equipo];
    if (v) onElegir(v);
  };

  const { width, height } = arte;
  return (
    <div
      ref={stage}
      className="iso fl-stage"
      data-theme="light"
      data-quieto={quieto ? "" : undefined}
      style={{ aspectRatio: `${width} / ${height}` }}
      onClick={elegir}
    >
      <svg
        ref={atras}
        className="iso-svg fl-capa"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        focusable="false"
        dangerouslySetInnerHTML={{ __html: arte.atras }}
      />
      <svg
        className="iso-svg fl-capa fl-adelante"
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        focusable="false"
        // Efectos arriba de todo: debajo de estantes y tachos no se veian.
        dangerouslySetInnerHTML={{ __html: arte.adelante + arte.efectos }}
      />
    </div>
  );
}
