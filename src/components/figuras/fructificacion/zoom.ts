/** Zoom y paneo de la figura: `translate(x, y) scale(s)` con origen arriba a la izquierda. */
export interface Vista {
  s: number;
  x: number;
  y: number;
}

export const VISTA_INICIAL: Vista = { s: 1, x: 0, y: 0 };
export const ZOOM_MAX = 4;

/** El dibujo siempre cubre el cuadro: sin zoom no se mueve y con zoom no deja huecos en los bordes. */
function limitar({ s, x, y }: Vista, w: number, h: number): Vista {
  const z = Math.min(ZOOM_MAX, Math.max(1, s));
  return { s: z, x: Math.min(0, Math.max(w - w * z, x)), y: Math.min(0, Math.max(h - h * z, y)) };
}

/** Multiplica el zoom por `factor` dejando quieto el punto (px, py) del cuadro. */
export function zoomEn(v: Vista, factor: number, px: number, py: number, w: number, h: number): Vista {
  const s = Math.min(ZOOM_MAX, Math.max(1, v.s * factor));
  const k = s / v.s;
  return limitar({ s, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, w, h);
}

export function mover(v: Vista, dx: number, dy: number, w: number, h: number): Vista {
  return limitar({ s: v.s, x: v.x + dx, y: v.y + dy }, w, h);
}
