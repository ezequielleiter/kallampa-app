import { describe, it, expect, beforeEach } from "vitest";
import { GET } from "./route";
import {
  callRoute,
  makeUser,
  authHeaders,
  makeBatchConRecipiente,
  makeClonacion,
  colonizarPlacas,
  makeFrascoLiquido,
} from "@/test-utils/api-test-helpers";

let user: Awaited<ReturnType<typeof makeUser>>;
let headers: Record<string, string>;

beforeEach(async () => {
  user = await makeUser();
  headers = authHeaders(user);
});

const buscar = (codigo: string, h = headers) => callRoute(GET, { headers: h, searchParams: { codigo } });

describe("GET /api/etiquetas", () => {
  it("encuentra frascos de grano y recipientes, con su lote", async () => {
    const { batch, recipiente } = await makeBatchConRecipiente({ userId: user._id, headers });

    const jar = await buscar(batch.jars[0].numeroGuia.toLowerCase());
    expect(jar.status).toBe(200);
    expect(jar.json.data).toMatchObject({
      tipo: "jar",
      codigo: batch.jars[0].numeroGuia,
      padre: { numeroLote: batch.numeroLote },
      href: `/lotes/${batch._id}`,
    });
    expect(jar.json.data.fungus.nombre).toBeTruthy();

    const rec = await buscar(recipiente.numeroSeguimiento);
    expect(rec.status).toBe(200);
    expect(rec.json.data).toMatchObject({ tipo: "recipiente", estado: "incubando", href: `/lotes/${batch._id}` });
    // Ficha: el frasco sabe en que recipiente termino y el recipiente de que frasco salio.
    expect(jar.json.data.ficha.derivados).toEqual([
      expect.objectContaining({ tipo: "recipiente", codigo: recipiente.numeroSeguimiento, href: `/lotes/${batch._id}` }),
    ]);
    expect(jar.json.data.ficha.fecha).toBeTruthy();
    expect(rec.json.data.ficha).toMatchObject({
      origen: [{ tipo: "jar", codigo: batch.jars[0].numeroGuia }],
      pesoKg: recipiente.pesoSustratoKg,
      oleadas: 0,
      cosechadoKg: 0,
    });
    expect(rec.json.data.ficha.sustrato).toBeTruthy();
  });

  it("encuentra placas y frascos líquidos, con su clonación", async () => {
    const clonacion = await makeClonacion({ userId: user._id, headers, cantidadPlacas: 1 });
    const [placaId] = await colonizarPlacas(clonacion.placas, { userId: user._id, headers });
    const liquido = await makeFrascoLiquido({ userId: user._id, headers, origenPlacaId: placaId });

    const placa = await buscar(clonacion.placas[0].numeroPlaca);
    expect(placa.status).toBe(200);
    expect(placa.json.data).toMatchObject({
      tipo: "placa",
      estado: "colonizado",
      padre: { numeroLote: clonacion.numeroLote },
      href: `/clonacion/${clonacion._id}`,
    });

    const liq = await buscar(liquido.numeroGuia);
    expect(liq.status).toBe(200);
    expect(liq.json.data).toMatchObject({ tipo: "frascoLiquido", href: `/clonacion/${clonacion._id}` });
    expect(placa.json.data.ficha.derivados).toEqual([expect.objectContaining({ tipo: "frascoLiquido", codigo: liquido.numeroGuia })]);
    expect(liq.json.data.ficha.origen).toEqual([expect.objectContaining({ tipo: "placa", codigo: clonacion.placas[0].numeroPlaca })]);
  });

  it("no muestra etiquetas de otro usuario", async () => {
    const { batch } = await makeBatchConRecipiente({ userId: user._id, headers });
    const otro = await makeUser();
    const { status } = await buscar(batch.jars[0].numeroGuia, authHeaders(otro));
    expect(status).toBe(404);
  });

  it("404 con el código en el mensaje, 400 sin código", async () => {
    const { status, json } = await buscar("L-9999-999-F99");
    expect(status).toBe(404);
    expect(json.error).toMatch(/L-9999-999-F99/);

    expect((await callRoute(GET, { headers })).status).toBe(400);
  });
});
