import { describe, expect, it } from "vitest";
import { armarHoy } from "./hoy";
import type { BatchListItem, Jar, Recipiente, Tarea } from "./types";

const ahora = new Date("2026-12-02T10:00:00");
const diasAtras = (n: number) => new Date(ahora.getTime() - n * 864e5).toISOString();

const lote = (id: string, estado: "en_progreso" | "finalizado" = "en_progreso") =>
  ({ _id: id, numeroLote: `OST-L-${id}`, fungusTypeId: { nombre: "Ostra" }, estadoDerivado: estado }) as unknown as BatchListItem;
const jar = (id: string, batchId: string, estado: Jar["estado"]): Jar => ({ _id: id, batchId, numeroGuia: `${batchId}-F${id}`, estado });
const rec = (id: string, batchId: string, estado: Recipiente["estado"], dias: number, esperados: number) =>
  ({
    _id: id,
    batchId,
    numeroSeguimiento: `R${id}`,
    estado,
    fechaInicioIncubacion: diasAtras(dias),
    diasEsperadosIncubacion: esperados,
    fechaInicioFructificacion: diasAtras(dias),
    diasEsperadosFructificacion: esperados,
    oleadas: [],
  }) as unknown as Recipiente;

describe("armarHoy", () => {
  it("agrupa por accion y deja afuera lo que no cumplio sus dias y los lotes terminados", () => {
    const hoy = armarHoy(
      {
        lotes: [lote("a"), lote("b", "finalizado")],
        jars: [jar("1", "a", "contaminado"), jar("2", "a", "colonizado"), jar("3", "a", "colonizado"), jar("4", "b", "contaminado")],
        recipientes: [rec("1", "a", "incubando", 25, 20), rec("2", "a", "incubando", 5, 20), rec("3", "a", "fructificando", 10, 10), rec("4", "b", "fructificando", 30, 10)],
        tareas: [
          { _id: "t1", titulo: "Regar", fecha: diasAtras(1), estado: "pendiente" },
          { _id: "t2", titulo: "Mañana", fecha: diasAtras(-1), estado: "pendiente" },
          { _id: "t3", titulo: "Hecha", fecha: diasAtras(0), estado: "hecha" },
        ] as Tarea[],
      },
      ahora
    );
    const por = Object.fromEntries(hoy.grupos.map((g) => [g.grupo, g.items]));
    expect(hoy.grupos.map((g) => g.grupo)).toEqual(["descartar", "cosechar", "fructificar", "incubar", "tareas"]);
    expect(por.descartar.map((i) => i.codigo)).toEqual(["a-F1"]);
    expect(por.incubar[0].count).toBe(2);
    expect(por.fructificar.map((i) => [i.codigo, i.demorado])).toEqual([["R1", true]]);
    expect(por.cosechar.map((i) => [i.codigo, i.demorado])).toEqual([["R3", false]]);
    expect(por.tareas.map((i) => i.tarea?.titulo)).toEqual(["Regar"]);
    expect([hoy.incubando, hoy.fructificando]).toEqual([2, 1]);
  });

  it("sin nada pendiente no devuelve grupos", () => {
    expect(armarHoy({ lotes: [], jars: [], recipientes: [], tareas: [] }, ahora).grupos).toEqual([]);
  });
});
