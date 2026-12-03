"use client";

import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "@/lib/validations/zod";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetBody,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/kallampa/Field";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api-client";
import type { FungusType, Recipiente } from "@/lib/types";
import { codigoCorto } from "./lote-view";
import { CamaraSelect, camaraUnica, useCamaras } from "./CamaraSelect";

function buildSchema(positivo: string) {
  return z.object({
    fechaInicioFructificacion: z.coerce.date(),
    diasEsperadosFructificacion: z.number(positivo).positive(positivo).optional(),
    invernaderoId: z.string().nullable().optional(),
  });
}
type FructificarInput = z.infer<ReturnType<typeof buildSchema>>;

interface FructificarSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Uno o varios (accion masiva): todos arrancan la fructificacion con la misma fecha. */
  recipientes: Recipiente[];
  fungusType: FungusType;
  onSuccess: () => void;
}

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

export function FructificarSheet({
  open,
  onOpenChange,
  recipientes,
  fungusType,
  onSuccess,
}: FructificarSheetProps) {
  const t = useTranslations("components.fructificarSheet");
  const schema = useMemo(() => buildSchema(t("errorPositivo")), [t]);
  const camaras = useCamaras();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      diasEsperadosFructificacion: fungusType.diasEsperadosDefault.fructificacion,
    },
  });

  // Con una sola camara de fructificacion activa, viene elegida.
  useEffect(() => {
    const unica = camaraUnica(camaras, "fructificacion");
    if (unica && getValues("invernaderoId") === undefined) setValue("invernaderoId", unica);
  }, [camaras, getValues, setValue]);

  async function onSubmit(data: FructificarInput) {
    const body = JSON.stringify(data);
    const res = await Promise.allSettled(
      recipientes.map((r) => apiFetch<Recipiente>(`/api/recipientes/${r._id}/fructificar`, { method: "POST", body }))
    );
    const fallidos = res.filter((r) => r.status === "rejected");
    const ok = res.length - fallidos.length;
    if (fallidos.length) {
      const motivo = (fallidos[0] as PromiseRejectedResult).reason;
      toast.error(
        res.length === 1 ? (motivo instanceof Error ? motivo.message : t("errorMessage")) : t("errorParcial", { ok, total: res.length })
      );
    } else {
      toast.success(
        res.length === 1
          ? t("successMessage", { codigo: codigoCorto(recipientes[0].numeroSeguimiento) })
          : t("successVarios", { count: res.length })
      );
    }
    if (ok) {
      onOpenChange(false);
      onSuccess();
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit(onSubmit)} noValidate>
          <SheetHeader
            meta={
              <Badge variant="secondary" className="tabular-nums">
                {recipientes.length === 1 ? recipientes[0].numeroSeguimiento : t("varios", { count: recipientes.length })}
              </Badge>
            }
          >
            <SheetTitle>{t("title")}</SheetTitle>
            <SheetDescription>{t("description")}</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <Field label={t("fechaInicio")} error={errors.fechaInicioFructificacion?.message}>
              <Input
                type="date"
                defaultValue={todayInputValue()}
                {...register("fechaInicioFructificacion")}
              />
            </Field>
            <Field label={t("diasEsperados")} error={errors.diasEsperadosFructificacion?.message}>
              <Input
                type="number"
                inputMode="numeric"
                aria-invalid={!!errors.diasEsperadosFructificacion}
                {...register("diasEsperadosFructificacion", {
                  setValueAs: (v) => (v === "" ? undefined : Number(v)),
                })}
              />
            </Field>
            <Field label={t("camara")} optional hint={t("camaraHint")}>
              <Controller
                control={control}
                name="invernaderoId"
                render={({ field }) => (
                  <CamaraSelect
                    camaras={camaras}
                    tipo="fructificacion"
                    value={field.value}
                    onChange={field.onChange}
                    ariaLabel={t("camara")}
                  />
                )}
              />
            </Field>
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancelar")}
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {t("confirmar")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
