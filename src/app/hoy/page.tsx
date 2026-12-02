"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import {
  BasketIcon,
  CalendarCheckIcon,
  FlaskIcon,
  type Icon,
  PlantIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/kallampa/PageHeader";
import { useBreadcrumbs } from "@/components/shared/Breadcrumbs";
import { EquipoCard } from "@/components/monitoreo/vista/EquipoCard";
import { useResumenEnVivo } from "@/components/monitoreo/vista/useResumenEnVivo";
import { codigoCorto } from "@/components/batch/lote-view";
import { apiFetch } from "@/lib/api-client";
import { armarHoy, type GrupoHoy, type Hoy, type ItemHoy } from "@/lib/hoy";
import { cn } from "@/lib/utils";
import type { BatchListItem, Jar, Recipiente, Tarea } from "@/lib/types";

const ICONO: Record<GrupoHoy, Icon> = {
  descartar: WarningCircleIcon,
  cosechar: BasketIcon,
  fructificar: PlantIcon,
  incubar: FlaskIcon,
  tareas: CalendarCheckIcon,
};

/** Inicio del panel: los invernaderos en vivo y lo que pide accion hoy en toda la produccion. */
export default function HoyPage() {
  const t = useTranslations("pages.hoy");
  const locale = useLocale();
  const [hoy, setHoy] = useState<Hoy | null>(null);
  const { resumen, ahora, vivo } = useResumenEnVivo();

  useBreadcrumbs([{ label: t("title") }]);

  useEffect(() => {
    let vigente = true;
    Promise.all([
      apiFetch<BatchListItem[]>("/api/batches"),
      apiFetch<Jar[]>("/api/jars?estado=colonizado,contaminado"),
      apiFetch<Recipiente[]>("/api/recipientes?estado=incubando,fructificando"),
      apiFetch<Tarea[]>("/api/tareas"),
    ]).then(
      ([lotes, jars, recipientes, tareas]) => vigente && setHoy(armarHoy({ lotes, jars, recipientes, tareas })),
      (err) => vigente && toast.error(err instanceof Error ? err.message : t("loadError"))
    );
    return () => {
      vigente = false;
    };
  }, [t]);

  const equipos = (resumen?.invernaderos ?? []).flatMap((inv) =>
    inv.equipos.map((e) => ({ equipo: e, invernadero: { _id: inv._id, nombre: inv.nombre } }))
  );
  const fecha = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        subtitle={
          <span className="first-letter:uppercase">
            {fecha}
            {hoy && ` · ${t("enCurso", { incubando: hoy.incubando, fructificando: hoy.fructificando })}`}
          </span>
        }
      />

      {/* Escritorio: lo que hay que hacer a la izquierda, los invernaderos al costado. */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <section aria-labelledby="hoy-tareas" className="flex flex-col gap-3">
          <h2 id="hoy-tareas" className="m-0 text-base font-medium">
            {t("paraHacer")}
          </h2>
          {hoy && hoy.grupos.length === 0 && (
            <p className="m-0 rounded-lg bg-surface-card px-5 py-6 text-[13.5px] text-text-muted shadow-sm">{t("vacio")}</p>
          )}
          {hoy && hoy.grupos.length > 0 && (
            <div className="rounded-lg bg-surface-card px-4 shadow-sm sm:px-5">
              {hoy.grupos.map(({ grupo, items }) => {
                const Icono = ICONO[grupo];
                return (
                  <section key={grupo} aria-labelledby={`hoy-${grupo}`} className="border-t border-divider py-4 first:border-t-0">
                    <h3 id={`hoy-${grupo}`} className="m-0 flex items-center gap-2 text-[14.5px] font-medium">
                      <Icono className={cn("size-[18px]", grupo === "descartar" ? "text-danger-text" : "text-text-muted")} />
                      {t(`grupos.${grupo}`)}
                      <span className="text-[12.5px] font-normal text-text-subtle tabular-nums">{items.length}</span>
                    </h3>
                    <ul className="m-0 mt-1 flex list-none flex-col p-0 pl-[26px]">
                      {items.map((it) => (
                        <Fila key={it.key} grupo={grupo} item={it} />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </section>

        {equipos.length > 0 && (
          <section aria-labelledby="hoy-invernaderos" className="flex flex-col gap-3">
            <h2 id="hoy-invernaderos" className="m-0 text-base font-medium">
              {t("invernaderos")}
            </h2>
            {equipos.map(({ equipo, invernadero }) => (
              <EquipoCard key={equipo.dispositivoId} equipo={equipo} invernadero={invernadero} ahora={ahora ?? 0} vivo={vivo[equipo.dispositivoId] ?? null} />
            ))}
          </section>
        )}
      </div>
    </PageContainer>
  );
}

function Fila({ grupo, item }: { grupo: GrupoHoy; item: ItemHoy }) {
  const t = useTranslations("pages.hoy");
  const texto =
    grupo === "tareas"
      ? item.tarea?.titulo
      : grupo === "incubar"
        ? t("filas.incubar", { count: item.count ?? 0 })
        : t(`filas.${grupo}`, { codigo: codigoCorto(item.codigo ?? ""), dia: item.dia ?? 0, total: item.total ?? 0 });
  const href = item.lote ? `/lotes/${item.lote._id}` : "/calendario";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
      <div className="min-w-0 flex-1">
        <div className={cn("text-[13.5px] font-medium", item.demorado && "text-danger-text")}>
          {texto}
          {item.demorado && <span className="ml-2 text-[12px] font-normal">{t("demorado")}</span>}
        </div>
        <div className="text-[12.5px] text-text-subtle">
          {item.lote ? `${item.lote.numeroLote} · ${item.lote.hongo}` : item.tarea?.descripcion}
        </div>
      </div>
      <Button variant="outline" size="sm" render={<Link href={href} />}>
        {item.lote ? t("abrirLote") : t("verCalendario")}
      </Button>
    </li>
  );
}
