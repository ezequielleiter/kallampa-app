import { cn } from "@/lib/utils";
import { PLACA, PLACA_K } from "./logo-paths";

/**
 * Logo de Kallampa: placa de tablero en tinta con KALLAMPA y dos tornillos en
 * amarillo señal (Archivo ancha 800, en contornos). Sin wordmark, la placa
 * cuadrada con la K (sin tornillos, que a tamaño de icono no se leen).
 * `size` es el alto en px.
 */
export function Logo({
  size = 24,
  wordmark = true,
  animated = false,
  className,
}: {
  size?: number;
  wordmark?: boolean;
  animated?: boolean;
  className?: string;
}) {
  const p = wordmark ? PLACA : PLACA_K;
  const [, , w, h] = p.viewBox.split(" ").map(Number);
  return (
    <svg
      viewBox={p.viewBox}
      height={size}
      width={Math.round((size * w) / h)}
      role="img"
      aria-label="Kallampa"
      className={cn("shrink-0", className)}
      style={
        animated
          ? { transformOrigin: "50% 100%", animation: "k-cap .8s .2s cubic-bezier(.2,.7,.2,1) both" }
          : undefined
      }
    >
      <path d={p.placa} fill="var(--color-text, #1c2733)" />
      <path d={p.letras} fill="var(--color-accent-800, #f2c230)" />
      {p.ranuras && <path d={p.ranuras} fill="var(--color-text, #1c2733)" />}
    </svg>
  );
}
