import { describe, it, expect, beforeEach } from "vitest";
import { GET, PATCH } from "./route";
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
});
