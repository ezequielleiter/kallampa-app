import type { NextRequest } from "next/server";
import type { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import Jar from "@/models/Jar";
import Recipiente from "@/models/Recipiente";
import Placa from "@/models/Placa";
import FrascoLiquido from "@/models/FrascoLiquido";
import Batch from "@/models/Batch";
import Clonacion from "@/models/Clonacion";
import { ok, fail, handleApiError } from "@/lib/api-utils";
import { requireAuth } from "@/lib/api-auth";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET /api/etiquetas?codigo=L-2026-003-F01 — qué hay detrás del código de una etiqueta.
// El sufijo dice el tipo: -F frasco de grano, -R recipiente, -P placa, -L frasco líquido.
export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireAuth(req);
    await dbConnect();
    const codigo = new URL(req.url).searchParams.get("codigo")?.trim();

    if (!codigo) {
      return fail("parametro_codigo_requerido:El parametro codigo es requerido", 400);
    }

    const regex = new RegExp(`^${escapeRegExp(codigo)}$`, "i");
    const sufijo = codigo.match(/-([FRPL])\d+$/i)?.[1]?.toUpperCase();

    let item: { _id: unknown; estado: string; codigo: string; padreId: Types.ObjectId } | null = null;
    let tipo: "jar" | "recipiente" | "placa" | "frascoLiquido" | null = null;

    if (sufijo === "F") {
      const jar = await Jar.findOne({ userId, numeroGuia: regex }).lean();
      if (jar) [tipo, item] = ["jar", { _id: jar._id, estado: jar.estado, codigo: jar.numeroGuia, padreId: jar.batchId }];
    } else if (sufijo === "R") {
      const r = await Recipiente.findOne({ userId, numeroSeguimiento: regex }).lean();
      if (r) [tipo, item] = ["recipiente", { _id: r._id, estado: r.estado, codigo: r.numeroSeguimiento, padreId: r.batchId }];
    } else if (sufijo === "P") {
      const p = await Placa.findOne({ userId, numeroPlaca: regex }).lean();
      if (p) [tipo, item] = ["placa", { _id: p._id, estado: p.estado, codigo: p.numeroPlaca, padreId: p.clonacionId }];
    } else if (sufijo === "L") {
      const f = await FrascoLiquido.findOne({ userId, numeroGuia: regex }).lean();
      if (f) [tipo, item] = ["frascoLiquido", { _id: f._id, estado: f.estado, codigo: f.numeroGuia, padreId: f.clonacionId }];
    }

    if (!tipo || !item) {
      return fail(
        `etiqueta_no_encontrada:No se encontro nada con el codigo '${codigo}'`,
        404
      );
    }

    const esLote = tipo === "jar" || tipo === "recipiente";
    const filtro = { _id: item.padreId, userId };
    const campos = "numeroLote fungusTypeId";
    const padre = esLote
      ? await Batch.findOne(filtro).select(campos).populate("fungusTypeId").lean()
      : await Clonacion.findOne(filtro).select(campos).populate("fungusTypeId").lean();

    return ok({
      tipo,
      _id: item._id,
      codigo: item.codigo,
      estado: item.estado,
      padre: padre ? { _id: padre._id, numeroLote: padre.numeroLote } : null,
      fungus: padre?.fungusTypeId ?? null,
      href: padre ? `/${esLote ? "lotes" : "clonacion"}/${padre._id}` : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
