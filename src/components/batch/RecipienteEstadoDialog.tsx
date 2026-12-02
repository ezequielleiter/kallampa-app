"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/kallampa/Field";
import { apiFetch } from "@/lib/api-client";
import type { RecipienteEstado } from "@/lib/constants";
import type { Recipiente } from "@/lib/types";
import { codigoCorto } from "./lote-view";

interface RecipienteEstadoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Uno o varios (accion masiva): todos pasan al mismo estado con el mismo motivo. */
  recipientes: Pick<Recipiente, "_id" | "numeroSeguimiento">[];
  estadoObjetivo: Extract<RecipienteEstado, "finalizado" | "contaminado" | "descartado">;
  onSuccess: () => void;
}

const TITULO_KEYS: Record<RecipienteEstadoDialogProps["estadoObjetivo"], string> = {
  finalizado: "tituloFinalizado",
  contaminado: "tituloContaminado",
  descartado: "tituloDescartado",
};

const DESCRIPCION_KEYS: Record<RecipienteEstadoDialogProps["estadoObjetivo"], string> = {
  finalizado: "descripcionFinalizado",
  contaminado: "descripcionContaminado",
  descartado: "descripcionDescartado",
};

export function RecipienteEstadoDialog({
  open,
  onOpenChange,
  recipientes,
  estadoObjetivo,
  onSuccess,
}: RecipienteEstadoDialogProps) {
  const t = useTranslations("components.recipienteEstadoDialog");
  const tEstado = useTranslations("estados.recipiente");
  const [motivo, setMotivo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleConfirm() {
    setSubmitting(true);
    const body = JSON.stringify({ estado: estadoObjetivo, motivo: motivo.trim() || undefined });
    const estado = tEstado(estadoObjetivo).toLowerCase();
    const res = await Promise.allSettled(
      recipientes.map((r) => apiFetch<Recipiente>(`/api/recipientes/${r._id}/estado`, { method: "POST", body }))
    );
    try {
      const fallidos = res.filter((r) => r.status === "rejected");
      const ok = res.length - fallidos.length;
      if (fallidos.length) {
        const motivoError = (fallidos[0] as PromiseRejectedResult).reason;
        toast.error(
          res.length === 1
            ? motivoError instanceof Error ? motivoError.message : t("errorMessage")
            : t("errorParcial", { ok, total: res.length })
        );
      } else {
        toast.success(
          res.length === 1
            ? t("successMessage", { codigo: codigoCorto(recipientes[0].numeroSeguimiento), estado })
            : t("successVarios", { count: res.length, estado })
        );
      }
      if (ok) {
        setMotivo("");
        onOpenChange(false);
        onSuccess();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(TITULO_KEYS[estadoObjetivo])}</AlertDialogTitle>
          <div className="text-[12.5px] text-text-muted tabular-nums">
            {recipientes.map((r) => codigoCorto(r.numeroSeguimiento)).join(", ")}
          </div>
          <AlertDialogDescription>{t(DESCRIPCION_KEYS[estadoObjetivo])}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field label={t("motivo")} optional>
          <Textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={t("motivoPlaceholder")}
          />
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancelar")}</AlertDialogCancel>
          <AlertDialogAction
            variant={estadoObjetivo === "finalizado" ? "default" : "destructive"}
            loading={submitting}
            onClick={handleConfirm}
          >
            {t("confirmar")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
