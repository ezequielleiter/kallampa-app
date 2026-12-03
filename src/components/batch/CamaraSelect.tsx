"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiFetch } from "@/lib/api-client";
import { TIPO_INVERNADERO_DEFAULT, type TipoInvernadero } from "@/lib/invernadero-modelos";
import type { Invernadero } from "@/lib/types";

const SIN_CAMARA = "";

export function useCamaras() {
  const [camaras, setCamaras] = useState<Invernadero[]>([]);
  useEffect(() => {
    apiFetch<Invernadero[]>("/api/invernaderos").then(setCamaras, () => {});
  }, []);
  return camaras;
}

// Activas del tipo pedido; la asignada se muestra aunque este inactiva.
export function camarasDeTipo(camaras: Invernadero[], tipo: TipoInvernadero, asignada?: string | null) {
  return camaras.filter(
    (c) => (c.activo && (c.tipo ?? TIPO_INVERNADERO_DEFAULT) === tipo) || c._id === asignada
  );
}

// La unica activa de ese tipo, para preseleccionarla. Con varias no se elige ninguna.
export function camaraUnica(camaras: Invernadero[], tipo: TipoInvernadero) {
  const deTipo = camarasDeTipo(camaras, tipo);
  return deTipo.length === 1 ? deTipo[0]._id : null;
}

interface CamaraSelectProps {
  camaras: Invernadero[];
  tipo: TipoInvernadero;
  value: string | null | undefined;
  onChange: (invernaderoId: string | null) => void;
  ariaLabel: string;
  size?: "sm" | "default";
  className?: string;
}

export function CamaraSelect({ camaras, tipo, value, onChange, ariaLabel, size, className }: CamaraSelectProps) {
  const t = useTranslations("components.camaraSelect");
  const opciones = [
    { value: SIN_CAMARA, label: t("sinCamara") },
    ...camarasDeTipo(camaras, tipo, value).map((c) => ({ value: c._id, label: c.nombre })),
  ];
  return (
    <Select
      items={opciones}
      value={value ?? SIN_CAMARA}
      onValueChange={(v) => onChange((v as string | null) || null)}
    >
      <SelectTrigger size={size} className={className ?? "w-full"} aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opciones.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
