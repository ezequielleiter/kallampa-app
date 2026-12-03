// Letras que el OCR confunde con dígitos (letra manuscrita).
const A_DIGITO: Record<string, string> = { O: "0", Q: "0", D: "0", I: "1", L: "1", T: "1", Z: "2", S: "5", G: "6", B: "8" };

const digitos = (s: string) => s.replace(/[A-Z]/g, (c) => A_DIGITO[c] ?? c);

/**
 * Convierte lo que leyó el OCR de una etiqueta en un código del sistema
 * (L-2026-003-F01, L-2026-003-R01, C-2026-001-P01, C-2026-001-L01), o null
 * si no se puede. Corrige separadores y letras confundidas con dígitos.
 */
export function normalizarCodigo(texto: string): string | null {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Las etiquetas a mano llevan un prefijo propio antes del código ("gr-", "GD-"): se descarta.
  return limpio.length >= 11 ? validar(limpio.slice(-11)) : null;
}

// prefijo(1) + año(4) + secuencia(3) + tipo(1) + número(2) = 11 caracteres
function validar(limpio: string): string | null {
  const prefijo = limpio[0] === "1" ? "L" : limpio[0] === "0" ? "C" : limpio[0];
  const anio = digitos(limpio.slice(1, 5));
  const seq = digitos(limpio.slice(5, 8));
  const tipo = limpio[8] === "1" ? "L" : limpio[8];
  const num = digitos(limpio.slice(9));

  const valido =
    /^\d{4}$/.test(anio) &&
    /^\d{3}$/.test(seq) &&
    /^\d{2}$/.test(num) &&
    ((prefijo === "L" && (tipo === "F" || tipo === "R")) ||
      (prefijo === "C" && (tipo === "P" || tipo === "L")));

  return valido ? `${prefijo}-${anio}-${seq}-${tipo}${num}` : null;
}

/** Link que lleva el QR de una etiqueta: al escanearlo abre lo que hay detras del codigo. */
export const urlEtiqueta = (origen: string, codigo: string) => `${origen}/e/${encodeURIComponent(codigo)}`;

/** Hoja de etiquetas para imprimir con estos codigos. */
export const hrefEtiquetas = (codigos: string[]) => `/etiquetas?codigos=${encodeURIComponent(codigos.join(","))}`;

/** Codigos de la URL de la hoja de etiquetas (separados por coma), sin vacios ni repetidos. */
export const codigosDe = (param: string | null) => [...new Set((param ?? "").split(",").map((c) => c.trim()).filter(Boolean))];

/** Parte el codigo en lote y pieza para la etiqueta: "L-2026-003-F01" → ["L-2026-003", "F01"]. */
export function partesCodigo(codigo: string): [string, string] {
  const i = codigo.lastIndexOf("-");
  return i > 0 ? [codigo.slice(0, i), codigo.slice(i + 1)] : ["", codigo];
}

/** Lugares de la hoja A4: 3 × 8 etiquetas de 70 × 37 mm. */
export const POR_HOJA = 24;

/**
 * Reparte los codigos en hojas. `desde` (1–24) saltea los primeros lugares de la
 * primera hoja, para aprovechar una hoja ya empezada; esos lugares quedan en null.
 */
export function hojasDeEtiquetas(codigos: string[], desde = 1): (string | null)[][] {
  const vacios = Math.min(Math.max(Math.trunc(desde) || 1, 1), POR_HOJA) - 1;
  const lugares: (string | null)[] = [...Array<null>(vacios).fill(null), ...codigos];
  const hojas: (string | null)[][] = [];
  for (let i = 0; i < lugares.length; i += POR_HOJA) hojas.push(lugares.slice(i, i + POR_HOJA));
  return codigos.length ? hojas : [];
}

/**
 * Codigo que trae un QR leido con la camara: el link de una etiqueta
 * (https://…/e/L-2026-003-F01) o el codigo solo. null si no es una etiqueta.
 */
export function codigoDeQr(texto: string): string | null {
  let crudo = texto.trim();
  try {
    crudo = decodeURIComponent(crudo);
  } catch {
    // Un % suelto: se busca en el texto tal cual.
  }
  // El numero de lote puede llevar adelante el prefijo de la especie (1 a 4 letras): ENK-L-2026-006-F05.
  const m = crudo.match(/(?:^|[/\s])((?:[A-Z]{1,4}-)?[LC]-\d{4}-\d{3}-[FRPL]\d{2,})(?:$|[?#\s])/i);
  return m ? m[1].toUpperCase() : null;
}
