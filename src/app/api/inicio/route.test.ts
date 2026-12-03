import { describe, it, expect, beforeEach } from "vitest";
import { GET } from "./route";
import {
  callRoute,
  makeUser,
  authHeaders,
  makeBatch,
  colonizarJars,
  makeRecipiente,
  makeInvernadero,
  makeTarea,
  makeLoteConCosecha,
  makeVenta,
} from "@/test-utils/api-test-helpers";

const DIA_MS = 24 * 60 * 60 * 1000;

let user: Awaited<ReturnType<typeof makeUser>>;
let headers: Record<string, string>;

beforeEach(async () => {
  user = await makeUser();
  headers = authHeaders(user);
});

const inicio = (hasta?: Date) =>
  callRoute(GET, { method: "GET", headers, searchParams: hasta ? { hasta: hasta.toISOString() } : undefined });

describe("GET /api/inicio", () => {
  it("devuelve todo vacio para una cuenta nueva", async () => {
    const { status, json } = await inicio();
    expect(status).toBe(200);
    expect(json.data.pendientes).toEqual({ tareas: [], etapas: [] });
    expect(json.data.alertas.lotesDemorados).toEqual([]);
    expect(json.data.produccion.lotesEnCurso).toBe(0);
    expect(json.data.camaras).toEqual([]);
  });

  it("solo trae las tareas pendientes que vencen antes de `hasta`", async () => {
    const hasta = new Date(Date.now() + DIA_MS);
    await makeTarea({ userId: user._id, headers, titulo: "atrasada", fecha: new Date(Date.now() - 3 * DIA_MS) });
    await makeTarea({ userId: user._id, headers, titulo: "hoy", fecha: new Date() });
    await makeTarea({ userId: user._id, headers, titulo: "hecha", fecha: new Date(), estado: "hecha" });
    await makeTarea({ userId: user._id, headers, titulo: "futura", fecha: new Date(Date.now() + 5 * DIA_MS) });

    const { json } = await inicio(hasta);
    expect(json.data.pendientes.tareas.map((t: { titulo: string }) => t.titulo)).toEqual(["atrasada", "hoy"]);
  });

  it("cuenta la produccion y los recipientes de cada camara", async () => {
    const incub = await makeInvernadero({ userId: user._id, headers, tipo: "incubacion", nombre: "Incubación 1" });
    await makeInvernadero({ userId: user._id, headers, tipo: "fructificacion", nombre: "Fructificación 1" });
    const batch = await makeBatch({ userId: user._id, headers, cantidadFrascos: 3 });
    const [jar1, jar2] = await colonizarJars(batch.jars.slice(0, 2), { userId: user._id, headers });
    await makeRecipiente({ userId: user._id, headers, batchId: batch._id, origenFrascoIds: [jar1], invernaderoId: incub._id });
    await makeRecipiente({ userId: user._id, headers, batchId: batch._id, origenFrascoIds: [jar2], invernaderoId: incub._id });

    const { json } = await inicio();
    const { produccion, camaras } = json.data;
    expect(produccion).toMatchObject({
      lotesEnCurso: 1,
      frascosColonizando: 1,
      recipientesIncubando: 2,
      recipientesFructificando: 0,
    });
    expect(camaras).toEqual([
      { _id: expect.any(String), nombre: "Fructificación 1", tipo: "fructificacion", recipientes: 0 },
      { _id: incub._id, nombre: "Incubación 1", tipo: "incubacion", recipientes: 2 },
    ]);
  });

  it("suma lo cosechado y vendido en los ultimos 30 dias", async () => {
    const { batch } = await makeLoteConCosecha({ userId: user._id, headers, cosechadoKg: 4 });
    await makeVenta({ userId: user._id, headers, items: [{ batchId: batch._id, kg: 1.5, precioPorKg: 2000 }] });

    const { json } = await inicio();
    expect(json.data.produccion.kgCosechados30d).toBe(4);
    expect(json.data.produccion.ventas30d).toEqual({ kg: 1.5, total: 3000 });
  });
});
