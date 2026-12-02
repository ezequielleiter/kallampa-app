import type { NextRequest } from "next/server";
import dbConnect from "@/lib/mongodb";
import Batch from "@/models/Batch";
import Recipiente from "@/models/Recipiente";
import FungusType from "@/models/FungusType";
import { ok, handleApiError, notFound, conflict, badRequest } from "@/lib/api-utils";
import { requireAuth } from "@/lib/api-auth";
import { fructificarRecipienteSchema } from "@/lib/validations/recipiente.schema";
import { validarCamaraRecipiente } from "@/lib/camara-recipiente";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth(req);
    await dbConnect();
    const { id } = await ctx.params;
    const body = await req.json();
    const parsed = fructificarRecipienteSchema.parse(body);

    const recipiente = await Recipiente.findOne({ _id: id, userId });
    if (!recipiente) throw notFound("recipiente_no_encontrado:Recipiente no encontrado");

    if (recipiente.estado !== "incubando") {
      throw conflict(
        `recipiente_no_incubando:Solo se puede pasar a fructificacion un recipiente en estado 'incubando' (estado actual: '${recipiente.estado}')`
      );
    }

    if (parsed.invernaderoId) await validarCamaraRecipiente(userId, parsed.invernaderoId, "fructificacion");

    let diasEsperadosFructificacion = parsed.diasEsperadosFructificacion;
    if (diasEsperadosFructificacion === undefined) {
      const batch = await Batch.findOne({ _id: recipiente.batchId, userId }).lean();
      if (!batch) throw badRequest("lote_recipiente_no_existe:El lote del recipiente ya no existe");
      const fungusType = await FungusType.findOne({ _id: batch.fungusTypeId, userId }).lean();
      if (!fungusType)
        throw badRequest("tipo_hongo_lote_no_existe:El tipo de hongo del lote ya no existe");
      diasEsperadosFructificacion = fungusType.diasEsperadosDefault.fructificacion;
    }

    recipiente.fechaInicioFructificacion = parsed.fechaInicioFructificacion;
    recipiente.diasEsperadosFructificacion = diasEsperadosFructificacion;
    recipiente.estado = "fructificando";
    recipiente.set("invernaderoId", parsed.invernaderoId ?? null);

    await recipiente.save();

    return ok(recipiente);
  } catch (err) {
    return handleApiError(err);
  }
}
