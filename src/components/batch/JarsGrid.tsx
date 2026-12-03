"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { GitBranchIcon, PlusIcon, QrCodeIcon, TrashIcon } from "@phosphor-icons/react";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StateSelect } from "@/components/kallampa/StateSelect";
import { EmptyState } from "@/components/kallampa/PageHeader";
import { RowCheck, SelectionBar } from "@/components/kallampa/SelectionBar";
import { JAR_ESTADOS, type JarEstado } from "@/lib/constants";
import { apiFetch } from "@/lib/api-client";
import { hrefEtiquetas } from "@/lib/etiqueta-codigo";
import type { Jar } from "@/lib/types";
import { AgregarFrascosDialog } from "./AgregarFrascosDialog";
import { codigoCorto } from "./lote-view";

// Lo que se marca de a muchos en la sala; "usado" lo pone la incubacion sola.
const MASIVOS: JarEstado[] = ["colonizado", "contaminado"];

interface JarsGridProps {
  batchId: string;
  numeroLote: string;
  jars: Jar[];
  onChanged: () => void;
}

export function JarsGrid({ batchId, numeroLote, jars, onChanged }: JarsGridProps) {
  const t = useTranslations("components.jarsGrid");
  const tEstado = useTranslations("estados.jar");
  const tCommon = useTranslations("common");
  const [agregarOpen, setAgregarOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Jar | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const seleccion = jars.filter((j) => elegidos.has(j._id));
  function elegir(id: string, v: boolean) {
    setElegidos((prev) => {
      const next = new Set(prev);
      if (v) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  // Todos los elegidos al mismo estado; el toast deshace devolviendo a cada uno el suyo.
  async function handleEstadoMasivo(estado: JarEstado) {
    const cambian = seleccion.filter((j) => j.estado !== estado);
    setElegidos(new Set());
    if (cambian.length === 0) return;
    const res = await Promise.allSettled(cambian.map((j) => patchEstado(j, estado)));
    const hechos = cambian.filter((_, i) => res[i].status === "fulfilled");
    const fallidos = cambian.length - hechos.length;
    if (fallidos) toast.error(t("errorMasivo", { count: fallidos }));
    if (hechos.length) {
      toast.success(t("masivoMessage", { count: hechos.length, estado: tEstado(estado).toLowerCase() }), {
        duration: 8000,
        action: {
          label: t("deshacer"),
          onClick: async () => {
            const vuelta = await Promise.allSettled(hechos.map((j) => patchEstado(j, j.estado)));
            if (vuelta.some((r) => r.status === "rejected")) toast.error(t("errorMessage"));
            else toast.success(t("masivoDeshecho", { count: hechos.length }));
            onChanged();
          },
        },
      });
    }
    onChanged();
  }

  async function patchEstado(jar: Jar, estado: JarEstado) {
    await apiFetch(`/api/jars/${jar._id}`, {
      method: "PATCH",
      body: JSON.stringify({ estado }),
    });
  }

  // El cambio se guarda al toque; el toast ofrece volver al estado anterior
  // (un toque de mas en "Contaminado" en la carpa no tiene que costar nada).
  async function handleEstadoChange(jar: Jar, estado: JarEstado) {
    const anterior = jar.estado;
    const codigo = codigoCorto(jar.numeroGuia);
    try {
      await patchEstado(jar, estado);
      toast.success(t("successMessage", { codigo, estado: tEstado(estado).toLowerCase() }), {
        duration: 8000,
        action: {
          label: t("deshacer"),
          onClick: async () => {
            try {
              await patchEstado(jar, anterior);
              toast.success(
                t("deshechoMessage", { codigo, estado: tEstado(anterior).toLowerCase() })
              );
              onChanged();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : t("errorMessage"));
            }
          },
        },
      });
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("errorMessage"));
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/jars/${deleteTarget._id}`, { method: "DELETE" });
      toast.success(t("eliminadoMessage", { codigo: deleteTarget.numeroGuia }));
      setDeleteTarget(null);
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("eliminarErrorMessage"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setAgregarOpen(true)}>
          <PlusIcon /> {t("agregar")}
        </Button>
      </div>

      {jars.length === 0 ? (
        <EmptyState>{t("emptyState")}</EmptyState>
      ) : (
        <Table minWidth={300}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <RowCheck
                  checked={seleccion.length === jars.length}
                  onChange={(v) => setElegidos(v ? new Set(jars.map((j) => j._id)) : new Set())}
                  label={t("elegirTodos")}
                />
              </TableHead>
              <TableHead className="whitespace-normal md:whitespace-nowrap">{t("numeroGuia")}</TableHead>
              <TableHead>{t("estado")}</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">{t("acciones")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jars.map((jar) => (
              <TableRow key={jar._id} data-state={elegidos.has(jar._id) ? "selected" : undefined}>
                <TableCell>
                  <RowCheck checked={elegidos.has(jar._id)} onChange={(v) => elegir(jar._id, v)} label={t("elegir", { codigo: jar.numeroGuia })} />
                </TableCell>
                <TableCell>
                  {/* En el celular alcanza con "F01": el lote ya esta en la cabecera. */}
                  <span className="md:hidden">{codigoCorto(jar.numeroGuia)}</span>
                  <span className="hidden md:inline">{jar.numeroGuia}</span>
                </TableCell>
                <TableCell>
                  <StateSelect
                    label={t("estadoDe", { codigo: jar.numeroGuia })}
                    width={128}
                    value={jar.estado}
                    options={JAR_ESTADOS.map((estado) => ({
                      value: estado,
                      label: tEstado(estado),
                    }))}
                    onChange={(v) => handleEstadoChange(jar, v as JarEstado)}
                  />
                </TableCell>
                <TableCell className="text-right">
                  {jar.estado === "colonizado" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("clonar")}
                      render={<Link href={`/clonacion/nueva?origenJarId=${jar._id}`} />}
                    >
                      <GitBranchIcon /> <span className="hidden sm:inline">{t("clonar")}</span>
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("eliminarDe", { codigo: jar.numeroGuia })}
                    onClick={() => setDeleteTarget(jar)}
                  >
                    <TrashIcon />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <SelectionBar count={seleccion.length} onClear={() => setElegidos(new Set())}>
        {MASIVOS.map((estado) => (
          <Button key={estado} size="sm" variant={estado === "colonizado" ? "default" : "destructive"} onClick={() => handleEstadoMasivo(estado)}>
            {t("marcarComo", { estado: tEstado(estado).toLowerCase() })}
          </Button>
        ))}
        <Button size="sm" variant="outline" render={<Link href={hrefEtiquetas(seleccion.map((j) => j.numeroGuia))} />}>
          <QrCodeIcon /> {t("imprimirEtiquetas")}
        </Button>
      </SelectionBar>

      <AgregarFrascosDialog
        open={agregarOpen}
        onOpenChange={setAgregarOpen}
        batchId={batchId}
        numeroLote={numeroLote}
        onSuccess={onChanged}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget && t("confirmEliminarTitle", { codigo: deleteTarget.numeroGuia })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("confirmEliminarDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" loading={deleting} onClick={handleDelete}>
              <TrashIcon /> {t("eliminar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
