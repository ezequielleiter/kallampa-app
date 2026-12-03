import { describe, it, expect } from "vitest";
import { codigoDeQr, codigosDe, hojasDeEtiquetas, hrefEtiquetas, normalizarCodigo, partesCodigo, urlEtiqueta } from "./etiqueta-codigo";

describe("normalizarCodigo", () => {
  it.each([
    ["L-2026-003-F01", "L-2026-003-F01"],
    ["l 2026 003 f01", "L-2026-003-F01"],
    ["L.2O26.OO3-F0l", "L-2026-003-F01"],
    ["L-2026-012-R03", "L-2026-012-R03"],
    ["C-2026-001-P02", "C-2026-001-P02"],
    ["C_2026_001_L01", "C-2026-001-L01"],
    ["C-2026-001-101", "C-2026-001-L01"],
    ["1-2026-003-F01", "L-2026-003-F01"],
    ["L-2026-003-FO1.", "L-2026-003-F01"],
    ["gr-L-2026-007-F05", "L-2026-007-F05"],
    ["ent- L- 2026 - 006-F04", "L-2026-006-F04"],
    ["GD-L-202G-001-F03", "L-2026-001-F03"],
    ["6D-L-2026-001-Fo1", "L-2026-001-F01"],
  ])("%s -> %s", (entrada, esperado) => {
    expect(normalizarCodigo(entrada)).toBe(esperado);
  });

  it.each(["", "hola", "L-2026-003", "L-2026-003-P01", "C-2026-001-F01", "X-2026-003-F01", "L-2026-003-F001"])(
    "rechaza %j",
    (entrada) => {
      expect(normalizarCodigo(entrada)).toBeNull();
    }
  );
});

describe("etiquetas con QR", () => {
  it("arma el link del QR y la hoja", () => {
    expect(urlEtiqueta("https://kallampa.app", "L-2026-003-F01")).toBe("https://kallampa.app/e/L-2026-003-F01");
    expect(hrefEtiquetas(["L-2026-003-F01", "L-2026-003-R01"])).toBe("/etiquetas?codigos=L-2026-003-F01%2CL-2026-003-R01");
    expect(codigosDe(" L-1-F01 ,,L-1-F01,L-1-R01 ")).toEqual(["L-1-F01", "L-1-R01"]);
    expect(codigosDe(null)).toEqual([]);
    expect(partesCodigo("C-2026-001-P12")).toEqual(["C-2026-001", "P12"]);
  });

  it("reparte en hojas de 24 y saltea los lugares ya usados", () => {
    const cods = Array.from({ length: 30 }, (_, i) => `L-2026-001-F${String(i + 1).padStart(2, "0")}`);
    expect(hojasDeEtiquetas(cods).map((h) => h.length)).toEqual([24, 6]);
    const conHueco = hojasDeEtiquetas(cods.slice(0, 3), 23);
    expect(conHueco.map((h) => h.length)).toEqual([24, 1]);
    expect(conHueco[0].slice(21)).toEqual([null, cods[0], cods[1]]);
    expect(hojasDeEtiquetas(cods.slice(0, 2), 99)[0].filter((c) => c === null)).toHaveLength(23);
    expect(hojasDeEtiquetas([], 5)).toEqual([]);
  });
});

describe("codigoDeQr", () => {
  it.each([
    ["https://kallampa-app.vercel.app/e/L-2026-003-F01", "L-2026-003-F01"],
    ["http://localhost:3000/e/C-2026-001-P12?x=1", "C-2026-001-P12"],
    ["https://x.app/e/L-2026-003-R01%20", "L-2026-003-R01"],
    ["l-2026-003-f01", "L-2026-003-F01"],
    ["https://kallampa-app.vercel.app/e/ENK-L-2026-006-F05", "ENK-L-2026-006-F05"],
    ["gd-c-2026-002-p03", "GD-C-2026-002-P03"],
    ["  C-2026-010-L03 ", "C-2026-010-L03"],
  ])("%s → %s", (texto, codigo) => {
    expect(codigoDeQr(texto)).toBe(codigo);
  });

  it.each(["https://otro-sitio.com/promo", "WIFI:S:casa;T:WPA;P:1234;;", "XL-2026-003-F01", "ABCDE-L-2026-003-F01", "L-2026-003-X01", "100%"])("%s no es una etiqueta", (texto) => {
    expect(codigoDeQr(texto)).toBeNull();
  });
});
