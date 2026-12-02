import type { NextRequest } from "next/server";
import { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import Tarea from "@/models/Tarea";
import Batch from "@/models/Batch";
import Jar from "@/models/Jar";
import Recipiente from "@/models/Recipiente";
import Placa from "@/models/Placa";
import Clonacion from "@/models/Clonacion";
import Venta from "@/models/Venta";
import Invernadero from "@/models/Invernadero";
import { ok, handleApiError } from "@/lib/api-utils";
import { requireAuth } from "@/lib/api-auth";
import {
  lotePillsPendientes,
  resumenLote,
  resumenClonacion,
  type LeanBatch,
  type LeanClonacion,
  type LeanJar,
  type LeanPlaca,
  type LeanRecipiente,
} from "@/lib/metrics";
import { TIPO_INVERNADERO_DEFAULT } from "@/lib/invernadero-modelos";

const DIA_MS = 24 * 60 * 60 * 1000;

const promedio = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null);

function agrupar<T>(items: T[], clave: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = clave(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(item);
  }
  return map;
}

// GET /api/inicio?hasta=<ISO> — todo lo del dashboard de inicio en un pedido.
// `hasta` es el fin del dia de hoy en la hora del usuario (sin el, fin del dia UTC):
// lo que vence antes de eso cuenta como pendiente de hoy.
export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireAuth(req);
    await dbConnect();

    const now = new Date();
    const hastaParam = new Date(new URL(req.url).searchParams.get("hasta") ?? "");
    const hasta = Number.isNaN(hastaParam.getTime())
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
      : hastaParam;
    const hace7 = new Date(now.getTime() - 7 * DIA_MS);
    const hace30 = new Date(now.getTime() - 30 * DIA_MS);

    const [tareas, batches, jars, recipientes, placasColonizando, camaras, contaminados, ventas] =
      await Promise.all([
        Tarea.find({ userId, estado: "pendiente", fecha: { $lt: hasta } }).sort({ fecha: 1 }).lean(),
        Batch.find({ userId }).lean() as unknown as Promise<(LeanBatch & { _id: unknown })[]>,
        Jar.find({ userId }).lean() as unknown as Promise<(LeanJar & { batchId: unknown })[]>,
        Recipiente.find({ userId }).lean() as unknown as Promise<
          (LeanRecipiente & { batchId: unknown; invernaderoId?: unknown })[]
        >,
        Placa.find({ userId, estado: "colonizando" }).lean() as unknown as Promise<
          (LeanPlaca & { clonacionId: unknown })[]
        >,
        Invernadero.find({ userId, activo: true }).select("nombre tipo").sort({ nombre: 1 }).lean(),
        Promise.all([
          Recipiente.countDocuments({ userId, estado: "contaminado", updatedAt: { $gte: hace7 } }),
          Jar.countDocuments({ userId, estado: "contaminado", updatedAt: { $gte: hace7 } }),
        ]),
        Venta.aggregate<{ kg: number; total: number }>([
          { $match: { userId: new Types.ObjectId(userId), fecha: { $gte: hace30 } } },
          { $unwind: "$items" },
          {
            $group: {
              _id: null,
              kg: { $sum: "$items.kg" },
              total: { $sum: { $multiply: ["$items.kg", "$items.precioPorKg"] } },
            },
          },
        ]),
      ]);

    const clonacionIds = [...new Set(placasColonizando.map((p) => String(p.clonacionId)))];
    const clonaciones = (await Clonacion.find({ userId, _id: { $in: clonacionIds } }).lean()) as unknown as (LeanClonacion & {
      _id: unknown;
    })[];

    const jarsColonizando = jars.filter((j) => j.estado === "colonizando");
    const incubando = recipientes.filter((r) => r.estado === "incubando");
    const fructificando = recipientes.filter((r) => r.estado === "fructificando");

    const etapas = lotePillsPendientes({
      jarsColonizando,
      batches: batches.filter((b) => jarsColonizando.some((j) => String(j.batchId) === String(b._id))),
      recipientesIncubando: incubando,
      recipientesFructificando: fructificando,
      placasColonizando,
      clonaciones: clonaciones.filter((c) => c.origenProceso === "placa"),
      desde: new Date(0),
      hasta,
    });

    const jarsPorLote = agrupar(jars, (j) => String(j.batchId));
    const recipientesPorLote = agrupar(recipientes, (r) => String(r.batchId));
    const lotes = batches.map((b) => ({
      _id: String(b._id),
      numeroLote: b.numeroLote,
      resumen: resumenLote(b, jarsPorLote.get(String(b._id)) ?? [], recipientesPorLote.get(String(b._id)) ?? []),
    }));
    const enCurso = lotes.filter((l) => l.resumen.estadoDerivado === "en_progreso");

    const placasPorClonacion = agrupar(placasColonizando, (p) => String(p.clonacionId));
    const clonacionesConAlertas = clonaciones
      .map((c) => ({
        _id: String(c._id),
        numeroLote: c.numeroLote,
        alertas: resumenClonacion(c, placasPorClonacion.get(String(c._id)) ?? [], []).alertas,
      }))
      .filter((c) => c.alertas > 0);

    const kgCosechados30d = recipientes
      .flatMap((r) => r.oleadas ?? [])
      .filter((o) => new Date(o.fecha) >= hace30)
      .reduce((acc, o) => acc + o.pesoKg, 0);

    const recipientesPorCamara = new Map<string, number>();
    for (const r of [...incubando, ...fructificando]) {
      if (!r.invernaderoId) continue;
      const k = String(r.invernaderoId);
      recipientesPorCamara.set(k, (recipientesPorCamara.get(k) ?? 0) + 1);
    }

    return ok({
      pendientes: { tareas, etapas },
      alertas: {
        lotesDemorados: enCurso
          .filter((l) => l.resumen.alertas > 0)
          .map((l) => ({ _id: l._id, numeroLote: l.numeroLote, alertas: l.resumen.alertas, diasDeDemora: l.resumen.diasDeDemora }))
          .sort((a, b) => b.diasDeDemora - a.diasDeDemora),
        clonacionesConAlertas,
        contaminados7d: { recipientes: contaminados[0], frascos: contaminados[1] },
      },
      produccion: {
        lotesEnCurso: enCurso.length,
        frascosColonizando: jarsColonizando.length,
        recipientesIncubando: incubando.length,
        recipientesFructificando: fructificando.length,
        kgCosechados30d,
        ventas30d: { kg: ventas[0]?.kg ?? 0, total: ventas[0]?.total ?? 0 },
        eficienciaBiologicaPromedio: promedio(
          lotes.map((l) => l.resumen.eficienciaBiologica).filter((v): v is number => v !== null)
        ),
        costoPorKgPromedio: promedio(
          lotes.map((l) => l.resumen.costoProduccion.costoPorKgProducido).filter((v): v is number => v !== null)
        ),
      },
      camaras: camaras.map((c) => ({
        _id: String(c._id),
        nombre: c.nombre,
        tipo: c.tipo ?? TIPO_INVERNADERO_DEFAULT,
        recipientes: recipientesPorCamara.get(String(c._id)) ?? 0,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
