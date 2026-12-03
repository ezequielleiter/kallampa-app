import { describe, it, expect, beforeEach } from "vitest";
import { GET, PATCH } from "./route";
import { POST as FRUCTIFICAR } from "./fructificar/route";
import { GET as LISTAR } from "../route";
import {
  callRoute,
  makeBatch,
  makeFungusType,
  colonizarJars,
  makeRecipiente,
  makeUser,
  authHeaders,
  makeBatchConRecipiente,
  makeInvernadero,
  fructificarRecipiente,
} from "@/test-utils/api-test-helpers";

let user: Awaited<ReturnType<typeof makeUser>>;
let headers: Record<string, string>;

beforeEach(async () => {
  user = await makeUser();
  headers = authHeaders(user);
});

describe("GET /api/recipientes/[id]", () => {
  it("devuelve el recipiente con su batch y el hongo poblados", async () => {
    const fungusType = await makeFungusType({
      userId: user._id,
      headers,
      diasEsperadosDefault: { inoculacionGrano: 14, incubacion: 20, fructificacion: 10 },
    });
    const batch = await makeBatch({ userId: user._id, headers, fungusTypeId: fungusType._id, cantidadFrascos: 1 });
    const [jarId] = await colonizarJars(batch.jars, { userId: user._id, headers });
    const recipiente = await makeRecipiente({ userId: user._id, headers, batchId: batch._id, origenFrascoIds: [jarId] });

    const { status, json } = await callRoute(GET, { headers, params: { id: recipiente._id } });

    expect(status).toBe(200);
    expect(json.data.numeroSeguimiento).toBe(recipiente.numeroSeguimiento);
    expect(json.data.batch.numeroLote).toBe(batch.numeroLote);
    expect(json.data.batch.fungusTypeId.nombre).toBe(fungusType.nombre);
  });

  it("404 en un recipiente inexistente", async () => {
    const { status } = await callRoute(GET, { headers, params: { id: "507f1f77bcf86cd799439011" } });
    expect(status).toBe(404);
  });
});

describe("PATCH /api/recipientes/[id] (invernadero)", () => {
  const patch = (id: string, invernaderoId: string | null, h = headers) =>
    callRoute(PATCH, { method: "PATCH", headers: h, params: { id }, body: { invernaderoId } });

  it("asigna y quita el invernadero de un recipiente fructificando", async () => {
    const { recipiente } = await makeBatchConRecipiente({ userId: user._id, headers });
    await fructificarRecipiente(recipiente._id, { userId: user._id, headers });
    const inv = await makeInvernadero({ userId: user._id, headers });

    const asignado = await patch(recipiente._id, inv._id);
    expect(asignado.status).toBe(200);
    expect(asignado.json.data.invernaderoId).toBe(inv._id);

    const quitado = await patch(recipiente._id, null);
    expect(quitado.status).toBe(200);
    expect(quitado.json.data.invernaderoId).toBeNull();
  });

  it("409 si no esta fructificando; 404 con invernadero ajeno o id roto", async () => {
    const { recipiente } = await makeBatchConRecipiente({ userId: user._id, headers });
    const inv = await makeInvernadero({ userId: user._id, headers });
    expect((await patch(recipiente._id, inv._id)).status).toBe(409);

    await fructificarRecipiente(recipiente._id, { userId: user._id, headers });
    const otro = await makeUser();
    const ajeno = await makeInvernadero({ userId: otro._id, headers: authHeaders(otro) });
    expect((await patch(recipiente._id, ajeno._id)).status).toBe(404);
    expect((await patch(recipiente._id, "no-es-id")).status).toBe(404);
  });

  it("409 al asignar una camara de incubacion", async () => {
    const { recipiente } = await makeBatchConRecipiente({ userId: user._id, headers });
    await fructificarRecipiente(recipiente._id, { userId: user._id, headers });
    const incubacion = await makeInvernadero({ userId: user._id, headers, tipo: "incubacion" });
    expect((await patch(recipiente._id, incubacion._id)).status).toBe(409);
  });
});

describe("camaras por etapa", () => {
  const patch = (id: string, invernaderoId: string | null) =>
    callRoute(PATCH, { method: "PATCH", headers, params: { id }, body: { invernaderoId } });

  async function camaras() {
    return {
      incub1: await makeInvernadero({ userId: user._id, headers, tipo: "incubacion" }),
      incub2: await makeInvernadero({ userId: user._id, headers, tipo: "incubacion" }),
      fructi1: await makeInvernadero({ userId: user._id, headers, tipo: "fructificacion" }),
      fructi2: await makeInvernadero({ userId: user._id, headers, tipo: "fructificacion" }),
    };
  }

  it("crea el recipiente en una camara de incubacion y se puede mover a otra", async () => {
    const c = await camaras();
    const batch = await makeBatch({ userId: user._id, headers, cantidadFrascos: 2 });
    const [jar1, jar2] = await colonizarJars(batch.jars, { userId: user._id, headers });
    const r1 = await makeRecipiente({ userId: user._id, headers, batchId: batch._id, origenFrascoIds: [jar1], invernaderoId: c.incub1._id });
    const r2 = await makeRecipiente({ userId: user._id, headers, batchId: batch._id, origenFrascoIds: [jar2], invernaderoId: c.incub2._id });
    expect(r1.invernaderoId).toBe(c.incub1._id);
    expect(r2.invernaderoId).toBe(c.incub2._id);

    const movido = await patch(r1._id, c.incub2._id);
    expect(movido.status).toBe(200);
    expect(movido.json.data.invernaderoId).toBe(c.incub2._id);

    expect((await patch(r1._id, c.fructi1._id)).status).toBe(409);

    const enIncub2 = await callRoute(LISTAR, { method: "GET", headers, searchParams: { invernaderoId: c.incub2._id } });
    expect(enIncub2.json.data.map((r: { _id: string }) => r._id).sort()).toEqual([r1._id, r2._id].sort());
  });

  it("no crea un recipiente en una camara de fructificacion", async () => {
    const c = await camaras();
    const batch = await makeBatch({ userId: user._id, headers, cantidadFrascos: 1 });
    const [jar] = await colonizarJars(batch.jars, { userId: user._id, headers });
    await expect(
      makeRecipiente({ userId: user._id, headers, batchId: batch._id, origenFrascoIds: [jar], invernaderoId: c.fructi1._id })
    ).rejects.toThrow(/camara_no_incubacion/);
  });

  it("al fructificar pasa a la camara de fructificacion elegida, o queda sin camara", async () => {
    const c = await camaras();
    const batch = await makeBatch({ userId: user._id, headers, cantidadFrascos: 3 });
    const jars = await colonizarJars(batch.jars, { userId: user._id, headers });
    const creados = [];
    for (const j of jars) {
      creados.push(
        await makeRecipiente({ userId: user._id, headers, batchId: batch._id, origenFrascoIds: [j], invernaderoId: c.incub1._id })
      );
    }
    const [conCamara, sinCamara, mal] = creados;
    const fructificar = (id: string, invernaderoId?: string) =>
      callRoute(FRUCTIFICAR, {
        method: "POST",
        headers,
        params: { id },
        body: { fechaInicioFructificacion: new Date().toISOString(), ...(invernaderoId ? { invernaderoId } : {}) },
      });

    const a = await fructificar(conCamara._id, c.fructi2._id);
    expect(a.status).toBe(200);
    expect(a.json.data.invernaderoId).toBe(c.fructi2._id);

    const b = await fructificar(sinCamara._id);
    expect(b.status).toBe(200);
    expect(b.json.data.invernaderoId).toBeNull();

    expect((await fructificar(mal._id, c.incub2._id)).status).toBe(409);
  });
});
