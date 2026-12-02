// Modelos de invernadero armados que tienen figura en vivo en el monitoreo.
export const MODELOS_INVERNADERO = ["kallampa_fructificacion_1"] as const;
export type ModeloInvernadero = (typeof MODELOS_INVERNADERO)[number];

// Para que se usa la camara. Las viejas no tienen el campo: cuentan como fructificacion.
export const TIPOS_INVERNADERO = ["incubacion", "fructificacion"] as const;
export type TipoInvernadero = (typeof TIPOS_INVERNADERO)[number];
export const TIPO_INVERNADERO_DEFAULT: TipoInvernadero = "fructificacion";
