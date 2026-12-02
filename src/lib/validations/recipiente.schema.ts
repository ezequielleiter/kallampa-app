import { z } from "@/lib/validations/zod";
import { RECIPIENTE_ESTADOS } from "@/models/Recipiente";

const objectIdString = z.string().min(1, "id_requerido:Id requerido");

export const createRecipienteSchema = z.object({
  batchId: objectIdString,
  origenFrascoIds: z
    .array(objectIdString)
    .min(1, "frascos_origen_requeridos:Se requiere al menos un frasco de origen"),
  tipoSustratoId: objectIdString,
  pesoSustratoKg: z.number().positive("numero_positivo_requerido:Debe ser un número positivo"),
  precioPorKg: z.number().positive("numero_positivo_requerido:Debe ser un número positivo"),
  fechaInicioIncubacion: z.coerce.date(),
  diasEsperadosIncubacion: z
    .number()
    .positive("numero_positivo_requerido:Debe ser un número positivo")
    .optional(),
  // Camara de incubacion (opcional).
  invernaderoId: objectIdString.nullable().optional(),
});
export type CreateRecipienteInput = z.infer<typeof createRecipienteSchema>;

export const fructificarRecipienteSchema = z.object({
  fechaInicioFructificacion: z.coerce.date(),
  diasEsperadosFructificacion: z
    .number()
    .positive("numero_positivo_requerido:Debe ser un número positivo")
    .optional(),
  // Camara de fructificacion (opcional); sin ella el recipiente sale de la de incubacion.
  invernaderoId: objectIdString.nullable().optional(),
});
export type FructificarRecipienteInput = z.infer<typeof fructificarRecipienteSchema>;

// null = sin camara.
export const asignarInvernaderoSchema = z.object({
  invernaderoId: objectIdString.nullable(),
});

export const addOleadaSchema = z.object({
  fecha: z.coerce.date(),
  pesoKg: z.number().positive("numero_positivo_requerido:Debe ser un número positivo"),
  notas: z.string().trim().optional(),
});
export type AddOleadaInput = z.infer<typeof addOleadaSchema>;

export const updateOleadaSchema = z.object({
  fecha: z.coerce.date().optional(),
  pesoKg: z.number().positive("numero_positivo_requerido:Debe ser un número positivo").optional(),
  notas: z.string().trim().optional(),
});
export type UpdateOleadaInput = z.infer<typeof updateOleadaSchema>;

// Estados terminales que se pueden asignar manualmente. 'incubando' y
// 'fructificando' se alcanzan por su propio flujo (creacion / fructificar),
// nunca via este endpoint.
export const marcarEstadoRecipienteSchema = z.object({
  estado: z.enum(
    ["finalizado", "contaminado", "descartado"] as const,
    "estado_recipiente_invalido:Estado de recipiente invalido"
  ),
  motivo: z.string().trim().optional(),
});
export type MarcarEstadoRecipienteInput = z.infer<typeof marcarEstadoRecipienteSchema>;

// Re-exportado por conveniencia para quien quiera validar contra el enum
// completo del modelo (ej. filtros de query ?estado=).
export { RECIPIENTE_ESTADOS };
