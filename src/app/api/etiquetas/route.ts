import type { NextRequest } from "next/server";
import type { Types } from "mongoose";
import dbConnect from "@/lib/mongodb";
import Jar from "@/models/Jar";
import Recipiente from "@/models/Recipiente";
import Placa from "@/models/Placa";
import FrascoLiquido from "@/models/FrascoLiquido";
import Batch from "@/models/Batch";
import Clonacion from "@/models/Clonacion";
import GrainType from "@/models/GrainType";
import SubstrateType from "@/models/SubstrateType";
import Invernadero from "@/models/Invernadero";
import { ok, fail, handleApiError } from "@/lib/api-utils";
import { requireAuth } from "@/lib/api-auth";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type Pieza = "jar" | "recipiente" | "placa" | "frascoLiquido" | "lote" | "clonacion";
type Enlace = { tipo: Pieza; codigo: string; estado?: string; href: string };
type Ficha = {
  fecha?: Date | null;
  diasEsperados?: number | null;
  grano?: string | null;
  sustrato?: string | null;
  pesoKg?: number;
  camara?: string | null;
  oleadas?: number;
  cosechadoKg?: number;
  origen: Enlace[];
  derivados: Enlace[];
};
const nombre = (doc: { nombre?: string } | null) => doc?.nombre ?? null;
const aLote = (b: { _id: unknown; numeroLote: string }): Enlace => ({ tipo: "lote", codigo: b.numeroLote, href: `/lotes/${b._id}` });
const aClonacion = (c: { _id: unknown; numeroLote: string }): Enlace => ({ tipo: "clonacion", codigo: c.numeroLote, href: `/clonacion/${c._id}` });

// GET /api/etiquetas?codigo=L-2026-003-F01 — qué hay detrás del código de una etiqueta,
// con lo que muestra la ficha del lector de QR: fecha, días, de dónde salió y qué salió.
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

    let item: { _id: Types.ObjectId; estado: string; codigo: string; padreId: Types.ObjectId } | null = null;
    let tipo: "jar" | "recipiente" | "placa" | "frascoLiquido" | null = null;
    const ficha: Ficha = { origen: [], derivados: [] };

    if (sufijo === "F") {
      const jar = await Jar.findOne({ userId, numeroGuia: regex }).lean();
      if (jar) {
        [tipo, item] = ["jar", { _id: jar._id, estado: jar.estado, codigo: jar.numeroGuia, padreId: jar.batchId }];
        const [recipientes, clonaciones] = await Promise.all([
          Recipiente.find({ userId, origenFrascoIds: jar._id }).select("numeroSeguimiento estado batchId").lean(),
          Clonacion.find({ userId, origenJarId: jar._id }).select("numeroLote").lean(),
        ]);
        ficha.derivados = [
          ...recipientes.map((r): Enlace => ({ tipo: "recipiente", codigo: r.numeroSeguimiento, estado: r.estado, href: `/lotes/${r.batchId}` })),
          ...clonaciones.map(aClonacion),
        ];
      }
    } else if (sufijo === "R") {
      const r = await Recipiente.findOne({ userId, numeroSeguimiento: regex }).lean();
      if (r) {
        [tipo, item] = ["recipiente", { _id: r._id, estado: r.estado, codigo: r.numeroSeguimiento, padreId: r.batchId }];
        const [sustrato, camara, frascos, clonaciones] = await Promise.all([
          SubstrateType.findById(r.tipoSustratoId).select("nombre").lean(),
          r.invernaderoId ? Invernadero.findOne({ _id: r.invernaderoId, userId }).select("nombre").lean() : null,
          Jar.find({ _id: { $in: r.origenFrascoIds }, userId }).select("numeroGuia estado batchId").lean(),
          Clonacion.find({ userId, origenRecipienteId: r._id }).select("numeroLote").lean(),
        ]);
        // Fructificando o despues, cuentan los dias de fructificacion.
        const fructifica = r.estado !== "incubando" && !!r.fechaInicioFructificacion;
        Object.assign(ficha, {
          fecha: fructifica ? r.fechaInicioFructificacion : r.fechaInicioIncubacion,
          diasEsperados: fructifica ? (r.diasEsperadosFructificacion ?? null) : r.diasEsperadosIncubacion,
          sustrato: nombre(sustrato),
          pesoKg: r.pesoSustratoKg,
          camara: nombre(camara),
          oleadas: r.oleadas.length,
          cosechadoKg: r.oleadas.reduce((t, o) => t + o.pesoKg, 0),
          origen: frascos.map((j): Enlace => ({ tipo: "jar", codigo: j.numeroGuia, estado: j.estado, href: `/lotes/${j.batchId}` })),
          derivados: clonaciones.map(aClonacion),
        });
      }
    } else if (sufijo === "P") {
      const p = await Placa.findOne({ userId, numeroPlaca: regex }).lean();
      if (p) {
        [tipo, item] = ["placa", { _id: p._id, estado: p.estado, codigo: p.numeroPlaca, padreId: p.clonacionId }];
        const liquidos = await FrascoLiquido.find({ userId, origenPlacaId: p._id }).select("numeroGuia estado clonacionId").lean();
        ficha.derivados = liquidos.map((f) => ({ tipo: "frascoLiquido", codigo: f.numeroGuia, estado: f.estado, href: `/clonacion/${f.clonacionId}` }));
      }
    } else if (sufijo === "L") {
      const f = await FrascoLiquido.findOne({ userId, numeroGuia: regex }).lean();
      if (f) {
        [tipo, item] = ["frascoLiquido", { _id: f._id, estado: f.estado, codigo: f.numeroGuia, padreId: f.clonacionId }];
        const [placa, lotes] = await Promise.all([
          f.origenPlacaId ? Placa.findOne({ _id: f.origenPlacaId, userId }).select("numeroPlaca estado clonacionId").lean() : null,
          Batch.find({ userId, origenFrascoLiquidoId: f._id }).select("numeroLote").lean(),
        ]);
        Object.assign(ficha, {
          fecha: f.fechaCreacion,
          origen: placa ? [{ tipo: "placa", codigo: placa.numeroPlaca, estado: placa.estado, href: `/clonacion/${placa.clonacionId}` }] : [],
          derivados: lotes.map(aLote),
        });
      }
    }

    if (!tipo || !item) {
      return fail(
        `etiqueta_no_encontrada:No se encontro nada con el codigo '${codigo}'`,
        404
      );
    }

    const esLote = tipo === "jar" || tipo === "recipiente";
    const filtro = { _id: item.padreId, userId };
    let padre: { _id: unknown; numeroLote: string; fungusTypeId?: unknown } | null;
    if (esLote) {
      const b = await Batch.findOne(filtro).select("numeroLote fungusTypeId inoculacionGrano").populate("fungusTypeId").lean();
      padre = b;
      // El frasco de grano toma la fecha y los dias de la inoculacion de su lote.
      if (b && tipo === "jar") {
        const grano = await GrainType.findById(b.inoculacionGrano.tipoGranoId).select("nombre").lean();
        Object.assign(ficha, { fecha: b.inoculacionGrano.fechaInicio, diasEsperados: b.inoculacionGrano.diasEsperados, grano: nombre(grano) });
      }
    } else {
      const c = await Clonacion.findOne(filtro).select("numeroLote fungusTypeId fechaInicio colonizacion").populate("fungusTypeId").lean();
      padre = c;
      if (c && tipo === "placa") {
        Object.assign(ficha, { fecha: c.colonizacion?.fechaInicio ?? c.fechaInicio, diasEsperados: c.colonizacion?.diasEsperados ?? null });
      }
    }

    return ok({
      tipo,
      _id: item._id,
      codigo: item.codigo,
      estado: item.estado,
      padre: padre ? { _id: padre._id, numeroLote: padre.numeroLote } : null,
      fungus: padre?.fungusTypeId ?? null,
      href: padre ? `/${esLote ? "lotes" : "clonacion"}/${padre._id}` : null,
      ficha,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
