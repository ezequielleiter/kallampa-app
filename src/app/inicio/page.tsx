"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  CalendarCheckIcon,
  CheckSquareIcon,
  DropIcon,
  FlaskIcon,
  PlantIcon,
  ThermometerSimpleIcon,
  WarningIcon,
  WifiSlashIcon,
} from "@phosphor-icons/react";
import { PageContainer, PageHeader, EmptyState } from "@/components/kallampa/PageHeader";
import { SectionCard } from "@/components/kallampa/SectionCard";
import { KpiGrid } from "@/components/kallampa/Kpi";
import { PendingList, type PendingItem } from "@/components/kallampa/PendingList";
import { useFormat } from "@/components/kallampa/useFormat";
import { useBreadcrumbs } from "@/components/shared/Breadcrumbs";
import { useResumenEnVivo } from "@/components/monitoreo/vista/useResumenEnVivo";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { InicioResponse } from "@/lib/types";
import type { EquipoResumen } from "@/lib/monitoreo/tipos";

const DIA_MS = 24 * 60 * 60 * 1000;
const MAX_PENDIENTES = 8;

function inicioDeHoy() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// Dias de atraso respecto de hoy (0 = vence hoy). Las fechas sin hora vienen en UTC.
function diasDeAtraso(fecha: string) {
  const [y, m, d] = fecha.slice(0, 10).split("-").map(Number);
  return Math.max(0, Math.round((inicioDeHoy().getTime() - new Date(y, m - 1, d).getTime()) / DIA_MS));
}

export default function InicioPage() {
  const t = useTranslations("pages.inicio");
  const tPill = useTranslations("estados.lotePill");
  const tCommon = useTranslations("common");
  const fmt = useFormat();
  const [data, setData] = useState<InicioResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { resumen, error: errorClima } = useResumenEnVivo();

  useBreadcrumbs([{ label: t("title") }]);

  useEffect(() => {
    const hasta = new Date(inicioDeHoy().getTime() + DIA_MS).toISOString();
    apiFetch<InicioResponse>(`/api/inicio?hasta=${encodeURIComponent(hasta)}`).then(setData, (err) =>
      setError(err instanceof Error ? err.message : t("loadError"))
    );
  }, [t]);

  const cuando = (fecha: string) => {
    const dias = diasDeAtraso(fecha);
    return dias === 0 ? t("hoy") : t("atrasado", { dias });
  };

  const pendientes: PendingItem[] = [
    ...(data?.pendientes.tareas ?? []).map((tarea) => ({
      key: `tarea-${tarea._id}`,
      icon: <CheckSquareIcon />,
      tone: diasDeAtraso(tarea.fecha) > 0 ? ("danger" as const) : undefined,
      text: (
        <Link href="/calendario" className="hover:text-accent-300">
          {tarea.titulo} · <span className="text-text-subtle">{cuando(tarea.fecha)}</span>
        </Link>
      ),
    })),
    ...(data?.pendientes.etapas ?? []).map((p) => ({
      key: `etapa-${p.tipo}-${p.codigo}`,
      icon: <CalendarCheckIcon />,
      tone: diasDeAtraso(p.fechaEsperada) > 0 ? ("danger" as const) : undefined,
      text: (
        <Link href={p.href} className="hover:text-accent-300">
          {t("etapaTermina", { etapa: tPill(p.tipo), codigo: p.codigo })} ·{" "}
          <span className="text-text-subtle">{cuando(p.fechaEsperada)}</span>
        </Link>
      ),
    })),
  ];

  const nombreCamara = new Map(data?.camaras.map((c) => [c._id, c.nombre]));
  const alertasClima: PendingItem[] = (resumen?.invernaderos ?? []).flatMap((inv) =>
    inv.equipos.flatMap((e) => {
      const camara = nombreCamara.get(inv._id) ?? inv.nombre;
      const items: PendingItem[] = [];
      if (e.conexion === "desconectado") {
        items.push({ key: `desc-${e.dispositivoId}`, icon: <WifiSlashIcon />, tone: "danger", text: t("equipoDesconectado", { camara, equipo: e.nombre }) });
      }
      if (e.fueraTemp) {
        items.push({ key: `temp-${e.dispositivoId}`, icon: <ThermometerSimpleIcon />, tone: "danger", text: t(e.fueraTemp === "alta" ? "tempAlta" : "tempBaja", { camara, valor: fmt.number(e.ahora.temperatura, 1) }) });
      }
      if (e.fueraHum) {
        items.push({ key: `hum-${e.dispositivoId}`, icon: <DropIcon />, tone: "danger", text: t(e.fueraHum === "alta" ? "humAlta" : "humBaja", { camara, valor: fmt.number(e.ahora.humedad, 0) }) });
      }
      return items;
    })
  );

  const alertas: PendingItem[] = data
    ? [
        ...data.alertas.lotesDemorados.map((l) => ({
          key: `lote-${l._id}`,
          icon: <PlantIcon />,
          tone: "danger" as const,
          text: (
            <Link href={`/lotes/${l._id}`} className="hover:text-accent-300">
              {t("loteDemorado", { lote: l.numeroLote, count: l.alertas, dias: l.diasDeDemora })}
            </Link>
          ),
        })),
        ...data.alertas.clonacionesConAlertas.map((c) => ({
          key: `clon-${c._id}`,
          icon: <FlaskIcon />,
          tone: "danger" as const,
          text: (
            <Link href={`/clonacion/${c._id}`} className="hover:text-accent-300">
              {t("clonacionDemorada", { lote: c.numeroLote, count: c.alertas })}
            </Link>
          ),
        })),
        ...(data.alertas.contaminados7d.recipientes + data.alertas.contaminados7d.frascos > 0
          ? [
              {
                key: "contaminados",
                icon: <WarningIcon />,
                tone: "danger" as const,
                text: t("contaminados", data.alertas.contaminados7d),
              },
            ]
          : []),
        ...alertasClima,
      ]
    : [];

  const p = data?.produccion;

  return (
    <PageContainer>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      {error ? (
        <EmptyState>{error}</EmptyState>
      ) : !data ? (
        <EmptyState>{t("loading")}</EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <PendingList title={t("pendientes")} items={pendientes.slice(0, MAX_PENDIENTES)} empty={t("sinPendientes")} />
              {pendientes.length > MAX_PENDIENTES && (
                <Link href="/calendario" className="self-end text-[12.5px] text-text-subtle hover:text-accent-300">
                  {t("verTodos", { count: pendientes.length })}
                </Link>
              )}
            </div>
            <SectionCard title={t("alertas")} meta={alertas.length > 0 ? String(alertas.length) : undefined}>
              {alertas.length === 0 ? (
                <p className="mt-3 text-[13px] text-text-subtle">{t("sinAlertas")}</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2.5 text-[13px] leading-[18px]">
                  {alertas.map((a) => (
                    <li key={a.key} className="flex items-start gap-2">
                      <span className="mt-px flex shrink-0 text-danger-text [&_svg]:size-4">{a.icon}</span>
                      <span>{a.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>

          <SectionCard
            title={t("camaras")}
            meta={errorClima ? t("sinClima") : undefined}
            actions={
              <Link href="/monitoreo" className="text-[12.5px] text-text-subtle hover:text-accent-300">
                {t("verMonitoreo")}
              </Link>
            }
          >
            {data.camaras.length === 0 ? (
              <p className="mt-3 text-[13px] text-text-subtle">
                {t("sinCamaras")}{" "}
                <Link href="/invernaderos" className="text-accent hover:text-accent-300">
                  {t("crearCamara")}
                </Link>
              </p>
            ) : (
              <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
                {data.camaras.map((c) => {
                  const equipos = resumen?.invernaderos.find((i) => i._id === c._id)?.equipos ?? [];
                  return (
                    <Link
                      key={c._id}
                      href={`/monitoreo/${c._id}`}
                      className="flex flex-col gap-2 rounded-md bg-surface-inset px-3.5 py-3 transition-colors hover:bg-hover"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium">{c.nombre}</span>
                        <span className="shrink-0 text-[11.5px] text-text-subtle">{tCommon(`tiposCamara.${c.tipo}`)}</span>
                      </div>
                      {equipos.length === 0 ? (
                        <span className="text-[12.5px] text-text-subtle">{resumen ? t("sinEquipos") : "—"}</span>
                      ) : (
                        equipos.map((e) => <ClimaEquipo key={e.dispositivoId} equipo={e} varios={equipos.length > 1} />)
                      )}
                      <span className="text-[12.5px] text-text-subtle">{t("recipientesEnCamara", { count: c.recipientes })}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {p && (
            <SectionCard title={t("produccion")}>
              <KpiGrid
                className="mt-3"
                items={[
                  { label: t("lotesEnCurso"), value: p.lotesEnCurso },
                  { label: t("frascosColonizando"), value: p.frascosColonizando },
                  { label: t("recipientesIncubando"), value: p.recipientesIncubando },
                  { label: t("recipientesFructificando"), value: p.recipientesFructificando },
                ]}
              />
              <KpiGrid
                className="mt-4 border-t border-divider pt-4"
                items={[
                  { label: t("cosechado30d"), value: fmt.kg(p.kgCosechados30d) },
                  { label: t("ventas30d"), value: fmt.money(p.ventas30d.total), note: fmt.kg(p.ventas30d.kg) },
                  { label: t("eficienciaBiologica"), value: fmt.pct(p.eficienciaBiologicaPromedio), note: t("promedioLotes") },
                  { label: t("costoPorKg"), value: fmt.money(p.costoPorKgPromedio), note: t("promedioLotes") },
                ]}
              />
            </SectionCard>
          )}
        </div>
      )}
    </PageContainer>
  );
}

function ClimaEquipo({ equipo, varios }: { equipo: EquipoResumen; varios: boolean }) {
  const fmt = useFormat();
  const t = useTranslations("pages.inicio");
  const { temperatura, humedad } = equipo.ahora;
  return (
    <div className="flex flex-col gap-0.5">
      {varios && <span className="text-[11.5px] text-text-subtle">{equipo.nombre}</span>}
      <div className="flex items-baseline gap-3 text-lg font-medium tabular-nums">
        <span className={cn(equipo.fueraTemp && "text-danger-text")}>
          {temperatura == null ? "—" : `${fmt.number(temperatura, 1)} °C`}
        </span>
        <span className={cn(equipo.fueraHum && "text-danger-text")}>
          {humedad == null ? "—" : `${fmt.number(humedad, 0)} %`}
        </span>
      </div>
      {equipo.conexion !== "conectado" && (
        <span className="text-[11.5px] text-text-subtle">{t(`conexion.${equipo.conexion}`)}</span>
      )}
    </div>
  );
}
