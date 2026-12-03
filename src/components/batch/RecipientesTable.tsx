"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";
import { hrefEtiquetas } from "@/lib/etiqueta-codigo";
import {
  PlusIcon,
  DotsThreeIcon,
  ArrowRightIcon,
  CheckIcon,
  WarningCircleIcon,
  TrashIcon,
  QrCodeIcon,
} from "@phosphor-icons/react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SectionCard } from "@/components/kallampa/SectionCard";
import { StatusTag } from "@/components/kallampa/StatusTag";
import { ProgressDays } from "@/components/kallampa/ProgressDays";
import { EmptyState } from "@/components/kallampa/PageHeader";
import { RowCheck, SelectionBar } from "@/components/kallampa/SelectionBar";
import { useFormat } from "@/components/kallampa/useFormat";
import { RECIPIENTE_ESTADOS_TERMINALES } from "@/lib/constants";
import { alertaRecipiente, getOrigenFrascosLabel } from "@/lib/recipiente-utils";
import type { FungusType, Jar, Recipiente } from "@/lib/types";
import { NuevoRecipienteSheet } from "./NuevoRecipienteSheet";
import { CamaraSelect, useCamaras } from "./CamaraSelect";
import { FructificarSheet } from "./FructificarSheet";
import { RecipienteEstadoDialog } from "./RecipienteEstadoDialog";
import { diasIncubacion, nombreSustrato } from "./lote-view";

interface RecipientesTableProps {
  batchId: string;
  fungusType: FungusType;
  jars: Jar[];
  recipientes: Recipiente[];
  onChanged: () => void;
}

type EstadoObjetivo = "finalizado" | "contaminado" | "descartado";

/** Seccion "02 Incubacion": recipientes del lote y sus acciones. */
export function RecipientesTable({
  batchId,
  fungusType,
  jars,
  recipientes,
  onChanged,
}: RecipientesTableProps) {
  const t = useTranslations("components.recipientesTable");
  const fmt = useFormat();
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const camaras = useCamaras();

  async function asignarCamara(r: Recipiente, invernaderoId: string | null) {
    try {
      await apiFetch(`/api/recipientes/${r._id}`, { method: "PATCH", body: JSON.stringify({ invernaderoId }) });
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("errorCamara"));
    }
  }

  // Solo mientras incuba: despues la camara se maneja en "03 Fructificacion".
  const camaraIncubacion = (r: Recipiente, size: "sm" | "default", className: string) =>
    r.estado === "incubando" ? (
      <CamaraSelect
        camaras={camaras}
        tipo="incubacion"
        value={r.invernaderoId}
        onChange={(id) => void asignarCamara(r, id)}
        size={size}
        className={className}
        ariaLabel={t("camaraDe", { codigo: r.numeroSeguimiento })}
      />
    ) : null;
  const [fructificarTarget, setFructificarTarget] = useState<Recipiente[] | null>(null);
  const [estadoTarget, setEstadoTarget] = useState<{
    recipientes: Recipiente[];
    estado: EstadoObjetivo;
  } | null>(null);
  // Seleccion para acciones masivas (solo recipientes que no terminaron).
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const activos = recipientes.filter((r) => !RECIPIENTE_ESTADOS_TERMINALES.includes(r.estado));
  const seleccion = activos.filter((r) => elegidos.has(r._id));
  const todosIncubando = seleccion.length > 0 && seleccion.every((r) => r.estado === "incubando");
  function elegir(id: string, v: boolean) {
    setElegidos((prev) => {
      const next = new Set(prev);
      if (v) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  function terminarAccion() {
    setElegidos(new Set());
    onChanged();
  }
  function casilla(r: Recipiente) {
    return <RowCheck checked={elegidos.has(r._id)} onChange={(v) => elegir(r._id, v)} label={t("elegir", { codigo: r.numeroSeguimiento })} />;
  }

  function acciones(r: Recipiente) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("accionesDe", { codigo: r.numeroSeguimiento })}
              className="text-text-muted hover:text-foreground"
            >
              <DotsThreeIcon weight="bold" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="min-w-52">
          {r.estado === "incubando" && (
            <DropdownMenuItem onClick={() => setFructificarTarget([r])}>
              <ArrowRightIcon /> {t("pasarAFructificacion")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={() => setEstadoTarget({ recipientes: [r], estado: "finalizado" })}
          >
            <CheckIcon /> {t("marcarFinalizado")}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setEstadoTarget({ recipientes: [r], estado: "contaminado" })}
          >
            <WarningCircleIcon /> {t("marcarContaminado")}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setEstadoTarget({ recipientes: [r], estado: "descartado" })}
          >
            <TrashIcon /> {t("marcarDescartado")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <SectionCard
      number="02"
      title={t("title")}
      meta={t("meta", { count: recipientes.length })}
      actions={
        <Button onClick={() => setNuevoOpen(true)}>
          <PlusIcon /> {t("nuevaIncubacion")}
        </Button>
      }
    >
      {recipientes.length === 0 ? (
        <EmptyState>{t("emptyState")}</EmptyState>
      ) : (
        <>
          {/* Celular: una tarjeta por recipiente en vez de 7 columnas. */}
          <ul className="m-0 flex list-none flex-col gap-2 p-0 md:hidden">
            {recipientes.map((r) => {
              const esTerminal = RECIPIENTE_ESTADOS_TERMINALES.includes(r.estado);
              const dias = diasIncubacion(r);
              const demorado = r.estado === "incubando" && alertaRecipiente(r).demorado;
              return (
                <li
                  key={r._id}
                  className="flex flex-col gap-2 rounded-md bg-surface-inset px-3.5 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      {!esTerminal && casilla(r)}
                      <span className="text-[13.5px] font-medium tabular-nums">
                        {r.numeroSeguimiento}
                      </span>
                      <StatusTag kind="recipiente" estado={r.estado} />
                    </div>
                    {!esTerminal && acciones(r)}
                  </div>
                  <p className="m-0 text-[12.5px] text-text-subtle tabular-nums">
                    {nombreSustrato(r)} · {fmt.kg(r.pesoSustratoKg)} · {getOrigenFrascosLabel(r)}
                  </p>
                  {camaraIncubacion(r, "sm", "w-full")}
                  {dias !== null && (
                    <ProgressDays
                      value={dias}
                      total={r.diasEsperadosIncubacion}
                      estado={r.estado === "incubando" ? "incubando" : "finalizado"}
                      late={demorado}
                    />
                  )}
                </li>
              );
            })}
          </ul>
          <Table minWidth={840} containerClassName="hidden md:block">
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  {activos.length > 0 && (
                    <RowCheck
                      checked={seleccion.length === activos.length}
                      onChange={(v) => setElegidos(v ? new Set(activos.map((r) => r._id)) : new Set())}
                      label={t("elegirTodos")}
                    />
                  )}
                </TableHead>
                <TableHead>{t("numeroSeguimiento")}</TableHead>
                <TableHead>{t("origen")}</TableHead>
                <TableHead>{t("sustrato")}</TableHead>
                <TableHead className="text-right">{t("peso")}</TableHead>
                <TableHead>{t("estado")}</TableHead>
                <TableHead>{t("dias")}</TableHead>
                <TableHead>{t("camara")}</TableHead>
                <TableHead className="w-10">
                  <span className="sr-only">{t("acciones")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recipientes.map((r) => {
                const esTerminal = RECIPIENTE_ESTADOS_TERMINALES.includes(r.estado);
                const dias = diasIncubacion(r);
                const demorado = r.estado === "incubando" && alertaRecipiente(r).demorado;
                return (
                  <TableRow key={r._id} data-state={elegidos.has(r._id) && !esTerminal ? "selected" : undefined}>
                    <TableCell>{!esTerminal && casilla(r)}</TableCell>
                    <TableCell>{r.numeroSeguimiento}</TableCell>
                    <TableCell className="max-w-48 truncate text-text-muted">
                      {getOrigenFrascosLabel(r)}
                    </TableCell>
                    <TableCell>{nombreSustrato(r)}</TableCell>
                    <TableCell className="text-right">{fmt.kg(r.pesoSustratoKg)}</TableCell>
                    <TableCell>
                      <StatusTag kind="recipiente" estado={r.estado} />
                    </TableCell>
                    <TableCell>
                      {dias !== null ? (
                        <ProgressDays
                          value={dias}
                          total={r.diasEsperadosIncubacion}
                          estado={r.estado === "incubando" ? "incubando" : "finalizado"}
                          late={demorado}
                        />
                      ) : (
                        <span className="text-text-subtle">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {camaraIncubacion(r, "sm", "w-full min-w-28 max-w-44") ?? (
                        <span className="text-text-subtle">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!esTerminal && acciones(r)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <SelectionBar count={seleccion.length} onClear={() => setElegidos(new Set())}>
            {todosIncubando && (
              <Button size="sm" onClick={() => setFructificarTarget(seleccion)}>
                <ArrowRightIcon /> {t("pasarAFructificacion")}
              </Button>
            )}
            <Button size="sm" onClick={() => setEstadoTarget({ recipientes: seleccion, estado: "finalizado" })}>
              <CheckIcon /> {t("finalizar")}
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setEstadoTarget({ recipientes: seleccion, estado: "contaminado" })}>
              <WarningCircleIcon /> {t("contaminado")}
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setEstadoTarget({ recipientes: seleccion, estado: "descartado" })}>
              <TrashIcon /> {t("descartar")}
            </Button>
            <Button size="sm" variant="outline" render={<Link href={hrefEtiquetas(seleccion.map((r) => r.numeroSeguimiento))} />}>
              <QrCodeIcon /> {t("imprimirEtiquetas")}
            </Button>
          </SelectionBar>
        </>
      )}

      <NuevoRecipienteSheet
        open={nuevoOpen}
        onOpenChange={setNuevoOpen}
        batchId={batchId}
        fungusType={fungusType}
        jars={jars}
        onSuccess={onChanged}
      />

      {fructificarTarget && (
        <FructificarSheet
          open={!!fructificarTarget}
          onOpenChange={(open) => {
            if (!open) setFructificarTarget(null);
          }}
          recipientes={fructificarTarget}
          fungusType={fungusType}
          onSuccess={terminarAccion}
        />
      )}

      {estadoTarget && (
        <RecipienteEstadoDialog
          open={!!estadoTarget}
          onOpenChange={(open) => {
            if (!open) setEstadoTarget(null);
          }}
          recipientes={estadoTarget.recipientes}
          estadoObjetivo={estadoTarget.estado}
          onSuccess={terminarAccion}
        />
      )}
    </SectionCard>
  );
}
