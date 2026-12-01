import { describe, it, expect } from "vitest";
import { VISTA_INICIAL, ZOOM_MAX, mover, zoomEn } from "./zoom";

describe("zoom de la figura", () => {
  it("el punto bajo el puntero queda quieto al hacer zoom", () => {
    const v = zoomEn(VISTA_INICIAL, 2, 300, 200, 640, 600);
    expect(v).toEqual({ s: 2, x: -300, y: -200 });
    // (300, 200) del cuadro sigue mostrando el mismo punto del dibujo: 300 = -300 + 300 * 2.
    expect(v.x + 300 * v.s).toBe(300);
  });

  it("no baja de 1 ni pasa del maximo; al volver a 1 queda centrado", () => {
    expect(zoomEn(VISTA_INICIAL, 0.5, 100, 100, 640, 600)).toEqual(VISTA_INICIAL);
    expect(zoomEn(VISTA_INICIAL, 50, 100, 100, 640, 600).s).toBe(ZOOM_MAX);
    const lejos = zoomEn(zoomEn(VISTA_INICIAL, 3, 600, 500, 640, 600), 1 / 3, 10, 10, 640, 600);
    expect(lejos).toEqual(VISTA_INICIAL);
  });

  it("el paneo no deja huecos en los bordes", () => {
    const v = zoomEn(VISTA_INICIAL, 2, 0, 0, 640, 600);
    expect(mover(v, 500, 500, 640, 600)).toEqual({ s: 2, x: 0, y: 0 });
    expect(mover(v, -5000, -5000, 640, 600)).toEqual({ s: 2, x: -640, y: -600 });
    expect(mover(VISTA_INICIAL, 50, 50, 640, 600)).toEqual(VISTA_INICIAL);
  });
});
