"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { GitBranchIcon } from "@phosphor-icons/react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectionCard } from "@/components/kallampa/SectionCard";
import { StatusTag } from "@/components/kallampa/StatusTag";
import { ProgressDays } from "@/components/kallampa/ProgressDays";
import { EmptyState } from "@/components/kallampa/PageHeader";
import { useFormat } from "@/components/kallampa/useFormat";
import { alertaRecipiente } from "@/lib/recipiente-utils";
import { apiFetch } from "@/lib/api-client";
import type { Invernadero, Recipiente } from "@/lib/types";
import { codigoCorto } from "./lote-view";

interface FructificacionSectionProps {
  recipientes: Recipiente[];
  onChanged: () => void;
}

const SIN_INVERNADERO = "";

/**
 * Seccion "03 Fructificacion": recipientes que ya pasaron a fructificar.
 * El pase a fructificacion se hace desde el menu de cada recipiente en
 * "02 Incubacion".
 */
export function FructificacionSection({ recipientes, onChanged }: FructificacionSectionProps) {
  const t = useTranslations("components.fructificacionSection");
  const fmt = useFormat();
  const [invernaderos, setInvernaderos] = useState<Invernadero[]>([]);

  useEffect(() => {
    apiFetch<Invernadero[]>("/api/invernaderos").then(setInvernaderos, () => {});
  }, []);

  const nombreInvernadero = (id?: string | null) => invernaderos.find((i) => i._id === id)?.nombre;
  // Los inactivos solo aparecen si ya estan asignados.
  const opciones = (r: Recipiente) => [
    { value: SIN_INVERNADERO, label: t("sinInvernadero") },
    ...invernaderos
      .filter((i) => i.activo || i._id === r.invernaderoId)
      .map((i) => ({ value: i._id, label: i.nombre })),
  ];

  async function asignar(r: Recipiente, invernaderoId: string | null) {
    try {
      await apiFetch(`/api/recipientes/${r._id}`, { method: "PATCH", body: JSON.stringify({ invernaderoId }) });
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("errorInvernadero"));
    }
  }
  const enFructificacion = recipientes.filter((r) => !!r.fechaInicioFructificacion);
  const activos = enFructificacion.filter((r) => r.estado === "fructificando").length;

  return (
    <SectionCard number="03" title={t("title")} meta={t("meta", { count: activos })}>
      {enFructificacion.length === 0 ? (
        <EmptyState>{t("emptyState")}</EmptyState>
      ) : (
        <Table minWidth={300}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("numeroSeguimiento")}</TableHead>
              <TableHead className="hidden sm:table-cell">{t("estado")}</TableHead>
              <TableHead className="hidden sm:table-cell">{t("inicioFructificacion")}</TableHead>
              <TableHead>{t("dias")}</TableHead>
              <TableHead>{t("invernadero")}</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">{t("acciones")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {enFructificacion.map((r) => {
              const alerta = alertaRecipiente(r);
              return (
                <TableRow key={r._id}>
                  <TableCell>
                    <span className="sm:hidden">{codigoCorto(r.numeroSeguimiento)}</span>
                    <span className="hidden sm:inline">{r.numeroSeguimiento}</span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <StatusTag kind="recipiente" estado={r.estado} />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {fmt.fecha(r.fechaInicioFructificacion)}
                  </TableCell>
                  <TableCell>
                    {r.estado === "fructificando" &&
                    alerta.diasTranscurridos !== null &&
                    alerta.diasEsperados !== null ? (
                      <ProgressDays
                        value={alerta.diasTranscurridos}
                        total={alerta.diasEsperados}
                        estado="fructificando"
                        late={alerta.demorado}
                      />
                    ) : (
                      <span className="text-text-subtle">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.estado === "fructificando" ? (
                      <Select
                        items={opciones(r)}
                        value={r.invernaderoId ?? SIN_INVERNADERO}
                        onValueChange={(v) => void asignar(r, (v as string | null) || null)}
                      >
                        <SelectTrigger size="sm" className="w-full min-w-28 max-w-48" aria-label={t("invernaderoDe", { codigo: r.numeroSeguimiento })}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {opciones(r).map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-text-subtle">{nombreInvernadero(r.invernaderoId) ?? "—"}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.estado === "fructificando" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t("clonar")}
                        render={<Link href={`/clonacion/nueva?origenRecipienteId=${r._id}`} />}
                      >
                        <GitBranchIcon /> <span className="hidden sm:inline">{t("clonar")}</span>
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  );
}
