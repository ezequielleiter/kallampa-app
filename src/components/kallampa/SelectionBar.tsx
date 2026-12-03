"use client";

import type * as React from "react";
import { useTranslations } from "next-intl";
import { XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

/**
 * Barra de acciones masivas: aparece pegada abajo de la pantalla cuando hay
 * filas elegidas (en la carpa, con el pulgar). Las acciones van como hijos.
 */
export function SelectionBar({ count, onClear, children }: { count: number; onClear: () => void; children: React.ReactNode }) {
  const t = useTranslations("components.selectionBar");
  if (count === 0) return null;
  return (
    <div
      role="toolbar"
      aria-label={t("label", { count })}
      className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-md bg-surface-card px-3 py-2 text-text shadow-[0_0_0_1.5px_var(--color-text),var(--shadow-lg)]"
    >
      <span className="mr-auto text-[13.5px] font-medium tabular-nums">{t("elegidos", { count })}</span>
      {children}
      <Button variant="ghost" size="icon-sm" aria-label={t("limpiar")} onClick={onClear}>
        <XIcon />
      </Button>
    </div>
  );
}

/** Casilla de seleccion de una fila, con un area de toque de 40px. */
export function RowCheck({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="-m-2 inline-flex size-10 cursor-pointer items-center justify-center">
      <input type="checkbox" className="size-4 accent-accent" checked={checked} aria-label={label} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
