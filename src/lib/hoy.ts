// Que hay que hacer hoy en toda la produccion: junta los pendientes de los
// lotes en curso (la misma regla que "Pendientes" del lote, ver
// LotePendientes.tsx) agrupados por la accion que piden.
import { alertaRecipiente } from "@/lib/recipiente-utils";
import type { BatchListItem, Jar, Recipiente, Tarea } from "@/lib/types";

export type GrupoHoy = "descartar" | "cosechar" | "fructificar" | "incubar" | "tareas";

export interface ItemHoy {
  key: string;
  /** Lote al que lleva la accion (las tareas no tienen). */
  lote?: { _id: string; numeroLote: string; hongo: string };
  codigo?: string;
  count?: number;
  dia?: number;
  total?: number;
  demorado?: boolean;
  tarea?: Tarea;
}

export interface Hoy {
  grupos: { grupo: GrupoHoy; items: ItemHoy[] }[];
  incubando: number;
  fructificando: number;
}

const ORDEN: GrupoHoy[] = ["descartar", "cosechar", "fructificar", "incubar", "tareas"];

export function armarHoy(
  { lotes, jars, recipientes, tareas }: { lotes: BatchListItem[]; jars: Jar[]; recipientes: Recipiente[]; tareas: Tarea[] },
  ahora = new Date()
): Hoy {
  const enCurso = new Map(
    lotes
      .filter((l) => l.estadoDerivado === "en_progreso")
      .map((l) => [l._id, { _id: l._id, numeroLote: l.numeroLote, hongo: l.fungusTypeId?.nombre ?? "—" }])
  );
  const grupos: Record<GrupoHoy, ItemHoy[]> = { descartar: [], cosechar: [], fructificar: [], incubar: [], tareas: [] };

  const colonizados = new Map<string, number>();
  for (const j of jars) {
    const lote = enCurso.get(j.batchId);
    if (!lote) continue;
    if (j.estado === "contaminado") grupos.descartar.push({ key: `jar-${j._id}`, lote, codigo: j.numeroGuia });
    if (j.estado === "colonizado") colonizados.set(j.batchId, (colonizados.get(j.batchId) ?? 0) + 1);
  }
  for (const [id, count] of colonizados) grupos.incubar.push({ key: `inc-${id}`, lote: enCurso.get(id), count });

  let incubando = 0;
  let fructificando = 0;
  for (const r of recipientes) {
    const lote = enCurso.get(r.batchId);
    if (!lote) continue;
    if (r.estado === "incubando") incubando++;
    if (r.estado === "fructificando") fructificando++;
    const a = alertaRecipiente(r);
    // Recien cuando cumplio los dias esperados pide una accion.
    if (a.diasTranscurridos === null || a.diasEsperados === null || a.diasTranscurridos < a.diasEsperados) continue;
    const item = { key: `rec-${r._id}`, lote, codigo: r.numeroSeguimiento, dia: a.diasTranscurridos, total: a.diasEsperados, demorado: a.demorado };
    grupos[r.estado === "incubando" ? "fructificar" : "cosechar"].push(item);
  }

  const finDeHoy = new Date(ahora);
  finDeHoy.setHours(23, 59, 59, 999);
  for (const t of tareas) {
    if (t.estado === "pendiente" && new Date(t.fecha) <= finDeHoy) grupos.tareas.push({ key: `tarea-${t._id}`, tarea: t });
  }

  // Lo mas atrasado primero dentro de cada grupo.
  for (const g of [grupos.cosechar, grupos.fructificar]) g.sort((x, y) => (y.dia ?? 0) - (y.total ?? 0) - ((x.dia ?? 0) - (x.total ?? 0)));
  return {
    grupos: ORDEN.filter((g) => grupos[g].length).map((grupo) => ({ grupo, items: grupos[grupo] })),
    incubando,
    fructificando,
  };
}
