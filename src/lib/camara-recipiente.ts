import { isValidObjectId } from "mongoose";
import Invernadero from "@/models/Invernadero";
import { conflict, notFound } from "@/lib/api-utils";
import { TIPO_INVERNADERO_DEFAULT, type TipoInvernadero } from "@/lib/invernadero-modelos";

const TIPO_INCORRECTO: Record<TipoInvernadero, string> = {
  incubacion: "camara_no_incubacion:Un recipiente que incuba va en una cámara de incubación",
  fructificacion: "camara_no_fructificacion:Un recipiente que fructifica va en una cámara de fructificación",
};

// Cada recipiente va en una camara del tipo de su etapa: de incubacion mientras
// incuba y de fructificacion despues.
export async function validarCamaraRecipiente(
  userId: string,
  invernaderoId: string,
  tipo: TipoInvernadero
) {
  const camara = isValidObjectId(invernaderoId)
    ? await Invernadero.findOne({ _id: invernaderoId, userId }, { tipo: 1 }).lean()
    : null;
  if (!camara) throw notFound("invernadero_no_encontrado:Cámara no encontrada");
  if ((camara.tipo ?? TIPO_INVERNADERO_DEFAULT) !== tipo) throw conflict(TIPO_INCORRECTO[tipo]);
}
