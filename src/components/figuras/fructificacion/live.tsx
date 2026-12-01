"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwiseIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { glCamera, glLayer } from "@/components/iso/gl.mjs";
import { useInView, useStillness } from "@/components/iso/react/live";
import type { ArteFigura } from "../tipos";
import { largoNiebla, type EstadoFigura } from "./model";
import { FRAGMENT, UNIFORMS } from "./shader";
import { P } from "./view";
import { VISTA_INICIAL, mover, zoomEn, type Vista } from "./zoom";

/** La niebla sale a ~0,5 m/s; el aire del conducto, mas rapido. */
const V_NIEBLA = 50;
const V_AIRE = 150;
const LARGO_AIRE = 86;
/** Vueltas por segundo que se ven en el rotor (no las reales: a esa velocidad no se veria nada). */
const VUELTAS = 1.4;
const ARRANCA = 0.8;
const FRENA = 2.5;
const PASO = (Math.PI * 2) / 5;
const MAX_DT = 1 / 30;

interface Chorro {
  cola: number;
  cabeza: number;
  nivel: number;
}

/** Avanza un chorro: con la fuente prendida crece la cabeza; apagada, la cola la alcanza y se va. */
function avanzar(c: Chorro, prendido: boolean, v: number, largo: number, dt: number) {
  if (prendido) {
    c.cola = 0;
    c.cabeza = Math.min(c.cabeza + v * dt, largo);
  } else if (c.cabeza > 0) {
    c.cola += v * dt;
    if (c.cola >= c.cabeza) c.cola = c.cabeza = 0;
  }
  const meta = c.cabeza > c.cola ? 1 : 0;
  c.nivel += (meta - c.nivel) * (1 - Math.exp(-dt / (meta ? 0.4 : 0.8)));
  return c.cabeza > 0 || c.nivel > 0.002;
}

/** Lo que dice el cartel de cada aparato (`data-info`) y de cada tacho visible (por orden de lugar). */
export interface Carteles {
  aparatos: Record<string, string>;
  tachos: string[];
}

/** Textos de los botones de zoom. */
export interface TextosZoom {
  acercar: string;
  alejar: string;
  restablecer: string;
}

/** Cada clic en +/− multiplica o divide el zoom por esto. */
const PASO_ZOOM = 1.5;

export function FructificacionVivo({ arte, estado, label, carteles, zoom }: { arte: ArteFigura; estado: EstadoFigura; label: string; carteles: Carteles; zoom: TextosZoom }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const atras = useRef<SVGSVGElement>(null);
  const enPantalla = useInView(stage);
  const quieto = useStillness();
  const meta = useRef(estado);
  const largo = largoNiebla(estado.humedad);
  const sim = useRef({ niebla: { cola: 0, cabeza: 0, nivel: 0 } as Chorro, aire: { cola: 0, cabeza: 0, nivel: 0 } as Chorro, vueltas: 0, angulo: 0, reloj: 0 });
  const capa = useRef<ReturnType<typeof glLayer>>(null);
  const despertar = useRef<() => void>(() => {});
  const [cartel, setCartel] = useState<{ texto: string; x: number; y: number; corrida: string } | null>(null);
  const cantidadTachos = carteles.tachos.length;
  const lienzo = useRef<HTMLDivElement>(null);
  const vista = useRef<Vista>(VISTA_INICIAL);
  /** Punteros apretados (mouse o dedos), para arrastrar y pellizcar. */
  const punteros = useRef(new Map<number, { x: number; y: number }>());

  const aplicar = (v: Vista) => {
    vista.current = v;
    if (lienzo.current) lienzo.current.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`;
    if (stage.current) stage.current.toggleAttribute("data-zoom", v.s > 1);
  };
  const tam = () => [stage.current?.clientWidth ?? 1, stage.current?.clientHeight ?? 1] as const;
  const zoomBoton = (factor: number) => {
    const [w, h] = tam();
    aplicar(zoomEn(vista.current, factor, w / 2, h / 2, w, h));
  };

  // Pellizco del trackpad (llega como rueda con ctrl). La rueda sola sigue scrolleando la pagina.
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const rueda = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const caja = s.getBoundingClientRect();
      aplicar(zoomEn(vista.current, Math.exp(-e.deltaY * 0.01), e.clientX - caja.left, e.clientY - caja.top, caja.width, caja.height));
    };
    s.addEventListener("wheel", rueda, { passive: false });
    return () => s.removeEventListener("wheel", rueda);
  }, []);

  const apretar = (e: React.PointerEvent) => {
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    mostrarCartel(e);
  };
  const soltar = (e: React.PointerEvent) => punteros.current.delete(e.pointerId);
  const moverPuntero = (e: React.PointerEvent) => {
    const ps = punteros.current;
    const antes = ps.get(e.pointerId);
    if (!antes) return mostrarCartel(e);
    const caja = stage.current?.getBoundingClientRect();
    if (!caja) return;
    if (ps.size >= 2) {
      // Pellizco: zoom por el cambio de distancia entre los dos dedos, alrededor del punto medio.
      const otro = [...ps.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (!otro) return;
      const d0 = Math.hypot(antes.x - otro.x, antes.y - otro.y);
      const d1 = Math.hypot(e.clientX - otro.x, e.clientY - otro.y);
      if (d0 > 0) aplicar(zoomEn(vista.current, d1 / d0, (e.clientX + otro.x) / 2 - caja.left, (e.clientY + otro.y) / 2 - caja.top, caja.width, caja.height));
      setCartel(null);
    } else if (vista.current.s > 1) {
      aplicar(mover(vista.current, e.clientX - antes.x, e.clientY - antes.y, caja.width, caja.height));
      setCartel(null);
    }
    ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  // Los tachos estan dibujados en todos los lugares; se ven los primeros `cantidadTachos`.
  useEffect(() => {
    atras.current?.querySelectorAll<SVGGElement>("[data-tacho]").forEach((g) => {
      if (Number(g.dataset.tacho) < cantidadTachos) g.removeAttribute("display");
      else g.setAttribute("display", "none");
    });
  }, [cantidadTachos]);

  const mostrarCartel = (e: React.PointerEvent) => {
    const pieza = (e.target as Element).closest<SVGElement>("[data-info],[data-tacho]");
    const texto = pieza?.dataset.info ? carteles.aparatos[pieza.dataset.info] : pieza ? carteles.tachos[Number(pieza.dataset.tacho)] : undefined;
    const caja = stage.current?.getBoundingClientRect();
    if (!texto || !caja) return setCartel(null);
    const x = e.clientX - caja.left;
    // Arriba del puntero; cerca de un borde se corre para no salirse de la figura.
    const corrida = x < 120 ? "-10%" : x > caja.width - 120 ? "-90%" : "-50%";
    setCartel({ texto, x, y: e.clientY - caja.top, corrida });
  };

  useEffect(() => {
    meta.current = estado;
    despertar.current();
  }, [estado]);

  // La capa WebGL se crea una vez; sin WebGL (o si se pierde el contexto) queda el respaldo SVG.
  useEffect(() => {
    const c = canvas.current;
    const s = stage.current;
    if (!c || !s) return;
    capa.current = glLayer({
      canvas: c,
      fragment: FRAGMENT,
      view: [arte.width, arte.height],
      camera: glCamera(P),
      uniforms: UNIFORMS,
      onError: () => {},
    });
    if (capa.current) s.dataset.gl = "";
    const perdida = () => {
      capa.current = null;
      delete s.dataset.gl;
    };
    c.addEventListener("webglcontextlost", perdida);
    return () => c.removeEventListener("webglcontextlost", perdida);
  }, [arte.width, arte.height]);

  useEffect(() => {
    const rotor = atras.current?.querySelector<SVGPathElement>("[data-rotor]") ?? null;
    const st = sim.current;
    let frame = 0;
    let ultimo = 0;

    const pintar = () => {
      const { niebla, aire } = st;
      const i = Math.floor((((st.angulo % PASO) + PASO) % PASO) / PASO * arte.rotor.length) % arte.rotor.length;
      rotor?.setAttribute("d", arte.rotor[i]);
      const valores = {
        uNiebla: niebla.nivel,
        uNieblaTramo: [niebla.cola, niebla.cabeza],
        uLargo: largo,
        uAire: aire.nivel,
        uAireTramo: [aire.cola, aire.cabeza],
      };
      if (niebla.nivel > 0.002 || aire.nivel > 0.002) capa.current?.draw(valores, st.reloj);
      else capa.current?.clear();
    };

    if (quieto) {
      // Un cuadro quieto que igual dice que esta prendido.
      const { humidificador, extractor } = meta.current;
      Object.assign(st.niebla, humidificador ? { cola: 0, cabeza: largo * 0.85, nivel: 1 } : { cola: 0, cabeza: 0, nivel: 0 });
      Object.assign(st.aire, extractor ? { cola: 0, cabeza: LARGO_AIRE * 0.7, nivel: 1 } : { cola: 0, cabeza: 0, nivel: 0 });
      st.reloj = 3.7;
      pintar();
      despertar.current = () => {
        const e = meta.current;
        Object.assign(st.niebla, e.humidificador ? { cabeza: largo * 0.85, nivel: 1 } : { cabeza: 0, nivel: 0 });
        Object.assign(st.aire, e.extractor ? { cabeza: LARGO_AIRE * 0.7, nivel: 1 } : { cabeza: 0, nivel: 0 });
        pintar();
      };
      return () => {
        despertar.current = () => {};
      };
    }

    const tick = (ahora: number) => {
      const dt = ultimo ? Math.min((ahora - ultimo) / 1000, MAX_DT) : 1 / 60;
      ultimo = ahora;
      st.reloj += dt;
      const { humidificador, extractor } = meta.current;
      const vNiebla = avanzar(st.niebla, humidificador === true, V_NIEBLA, largo + 8, dt);
      const vAire = avanzar(st.aire, extractor === true, V_AIRE, LARGO_AIRE, dt);
      const objetivo = extractor === true ? VUELTAS : 0;
      st.vueltas += (objetivo - st.vueltas) * (1 - Math.exp(-dt / (objetivo ? ARRANCA : FRENA)));
      if (!objetivo && st.vueltas < 0.005) st.vueltas = 0;
      st.angulo += st.vueltas * Math.PI * 2 * dt;
      pintar();
      frame = vNiebla || vAire || st.vueltas > 0 ? requestAnimationFrame(tick) : 0;
    };
    const correr = () => {
      if (!frame && enPantalla) {
        ultimo = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    despertar.current = correr;
    correr();
    return () => {
      cancelAnimationFrame(frame);
      despertar.current = () => {};
    };
  }, [enPantalla, quieto, largo, arte.rotor]);

  const { width, height } = arte;
  return (
    <div
      ref={stage}
      className="iso-stage fructificacion"
      style={{ position: "relative", aspectRatio: `${width} / ${height}` }}
      data-niebla={estado.humidificador ? "" : undefined}
      data-aire={estado.extractor ? "" : undefined}
      onPointerMove={moverPuntero}
      onPointerDown={apretar}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onPointerLeave={(e) => {
        soltar(e);
        setCartel(null);
      }}
    >
      <div ref={lienzo} className="fr-lienzo">
      <svg
        ref={atras}
        className="iso-svg fr-capa"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        focusable="false"
        dangerouslySetInnerHTML={{ __html: arte.atras + arte.respaldo }}
      />
      <canvas ref={canvas} className="fr-capa fr-gl" aria-hidden="true" />
      <svg className="iso-svg fr-capa" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: arte.adelante }} />
      </div>
      <div className="fr-zoom" onPointerDown={(e) => e.stopPropagation()}>
        <Button type="button" variant="outline" size="icon-sm" aria-label={zoom.acercar} title={zoom.acercar} onClick={() => zoomBoton(PASO_ZOOM)}>
          <MagnifyingGlassPlusIcon />
        </Button>
        <Button type="button" variant="outline" size="icon-sm" aria-label={zoom.alejar} title={zoom.alejar} onClick={() => zoomBoton(1 / PASO_ZOOM)}>
          <MagnifyingGlassMinusIcon />
        </Button>
        <Button type="button" variant="outline" size="icon-sm" aria-label={zoom.restablecer} title={zoom.restablecer} onClick={() => aplicar(VISTA_INICIAL)}>
          <ArrowCounterClockwiseIcon />
        </Button>
      </div>
      {cartel && (
        <div
          className="fr-cartel"
          role="tooltip"
          style={{ left: cartel.x, top: cartel.y, translate: `${cartel.corrida} calc(-100% - 12px)` }}
        >
          {cartel.texto}
        </div>
      )}
    </div>
  );
}
