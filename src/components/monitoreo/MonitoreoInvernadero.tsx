"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/kallampa/Logo";
import { SegmentedControl } from "@/components/kallampa/SegmentedControl";
import { MonitoreoPanel } from "@/components/monitoreo/MonitoreoPanel";
import { EquipoCard } from "@/components/monitoreo/vista/EquipoCard";
import { useResumenEnVivo } from "@/components/monitoreo/vista/useResumenEnVivo";
import { FiguraInvernadero, type TachoFigura } from "@/components/figuras/fructificacion/figure";
import { estadoFigura } from "@/components/figuras/fructificacion/model";
import type { ArteFigura } from "@/components/figuras/tipos";
import type { ModeloInvernadero } from "@/lib/invernadero-modelos";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { alertaRecipiente } from "@/lib/recipiente-utils";
import type { Invernadero, Recipiente } from "@/lib/types";

/** Monitoreo de un invernadero: figura en vivo (si su modelo tiene), tarjeta del equipo y graficas. */
export function MonitoreoInvernadero({ arte }: { arte: Partial<Record<ModeloInvernadero, ArteFigura>> }) {
  const t = useTranslations("pages.monitoreo");
  const tc = useTranslations("components.monitoreo");
  const { id } = useParams<{ id: string }>();
  const inicial = useSearchParams().get("dispositivo") ?? undefined;
  const [carga, setCarga] = useState<{ data: Invernadero | null; error?: string; cargando: boolean }>({ data: null, cargando: true });
  const [elegidoManual, setElegido] = useState<string | undefined>(inicial);
  const { resumen, ahora, mqtt, vivo, enVivo } = useResumenEnVivo();
  const [tachos, setTachos] = useState<TachoFigura[]>([]);

  useEffect(() => {
    let vigente = true;
    void Promise.resolve().then(() =>
      apiFetch<Invernadero>(`/api/invernaderos/${id}`).then(
        (data) => vigente && setCarga({ data, cargando: false }),
        (err) => vigente && setCarga({ data: null, error: err instanceof Error ? err.message : undefined, cargando: false })
      )
    );
    // Tachos que fructifican aca (los dibuja la figura); si falla, la figura queda sin tachos.
    type TachoApi = Recipiente & { batchId: { fungusTypeId: { nombre: string } | null } | null };
    apiFetch<TachoApi[]>(`/api/recipientes?invernaderoId=${id}`).then(
      (rs) =>
        vigente &&
        setTachos(
          rs.map((r) => {
            // Cumplio los dias de fructificacion: se resalta en la figura.
            const a = alertaRecipiente(r);
            const cosechar = a.diasTranscurridos !== null && a.diasEsperados !== null && a.diasTranscurridos >= a.diasEsperados;
            return { hongo: r.batchId?.fungusTypeId?.nombre ?? "—", codigo: r.numeroSeguimiento, cosechar };
          })
        ),
      () => {}
    );
    return () => {
      vigente = false;
    };
  }, [id]);

  const inv = carga.data;
  const conInflux = inv?.dispositivos?.some((d) => d.influxId) ?? false;
  const vinculados = inv?.dispositivos?.filter((d) => d.influxId) ?? [];
  const elegido = (vinculados.find((d) => d._id === elegidoManual) ?? vinculados[0])?._id;
  const equipos = resumen?.invernaderos.find((i) => i._id === id)?.equipos ?? [];
  const equipo = equipos.find((e) => e.dispositivoId === elegido) ?? null;
  const arteFigura = inv?.modelo ? arte[inv.modelo] : undefined;

  return (
    // Con figura la pantalla entra entera en el alto de la ventana (desde md).
    <div className={cn("flex min-h-dvh flex-col gap-3 p-4", arteFigura && "md:h-dvh md:min-h-0")}>
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Logo size={24} wordmark={false} />
          <h1 className="m-0 text-sm font-medium">{t("detalle.titulo")}</h1>
          {inv && <span className="truncate text-sm text-text-subtle">{inv.nombre}</span>}
        </div>
        {mqtt === "sin_config" && equipos.length > 0 && <p className="m-0 max-w-md text-xs text-text-subtle">{t("vivo.sinConfig")}</p>}
        {mqtt === "error" && <p className="m-0 max-w-md text-xs text-danger-text">{t("vivo.error")}</p>}
        {arteFigura && vinculados.length > 1 && elegido && (
          <SegmentedControl aria-label={tc("dispositivo")} value={elegido} onChange={setElegido} options={vinculados.map((d) => ({ value: d._id, label: d.nombre }))} />
        )}
        <Button variant="outline" size="sm" className="ml-auto" render={<Link href="/monitoreo" />}>
          <ArrowLeftIcon aria-hidden="true" />
          {t("detalle.volver")}
        </Button>
      </header>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        {carga.cargando ? (
          <Aviso>{t("cargando")}</Aviso>
        ) : !inv ? (
          <Aviso>{carga.error ?? t("detalle.noEncontrado")}</Aviso>
        ) : !conInflux ? (
          <Aviso>
            {t("detalle.sinInflux")}{" "}
            <Link href={`/invernaderos/${inv._id}`} className="text-text-accent underline-offset-4 hover:underline">
              {t("verInvernadero")}
            </Link>
          </Aviso>
        ) : (
          <>
            {(arteFigura || equipo) && (
              <div className={cn("grid items-start gap-3", arteFigura && "md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]")}>
                {arteFigura && (
                  <FiguraInvernadero modelo={inv.modelo} arte={arteFigura} estado={estadoFigura(equipo, equipo ? enVivo(equipo.dispositivoId) : false)} nombre={inv.nombre} tachos={tachos} />
                )}
                {equipo && (
                  <EquipoCard
                    equipo={equipo}
                    invernadero={inv}
                    ahora={ahora ?? 0}
                    vivo={vivo[equipo.dispositivoId] ?? null}
                    enlace={false}
                  />
                )}
              </div>
            )}
            {/* Sin figura queda el panel de graficas, que trae su propio selector de equipo. */}
            {!arteFigura && <MonitoreoPanel invernadero={inv} number="01" dispositivoInicial={inicial} onDispositivoChange={setElegido} />}
          </>
        )}
      </main>
    </div>
  );
}

function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-40 place-items-center rounded-lg border border-divider bg-surface-card p-6 text-center text-[13px] text-text-subtle">
      <p className="m-0">{children}</p>
    </div>
  );
}
