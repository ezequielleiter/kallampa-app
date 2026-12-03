"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { WarningCircleIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageContainer } from "@/components/kallampa/PageHeader";
import { apiFetch } from "@/lib/api-client";

/** Destino del QR de una etiqueta: busca el codigo y abre su lote o su clonacion. */
export default function EscaneoPage() {
  const { codigo } = useParams<{ codigo: string }>();
  const router = useRouter();
  const t = useTranslations("pages.escaneo");
  const [noEncontrada, setNoEncontrada] = useState(false);

  useEffect(() => {
    apiFetch<{ href: string | null }>(`/api/etiquetas?codigo=${encodeURIComponent(decodeURIComponent(codigo))}`).then(
      ({ href }) => (href ? router.replace(href) : setNoEncontrada(true)),
      () => setNoEncontrada(true)
    );
  }, [codigo, router]);

  return (
    <PageContainer>
      {noEncontrada ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="m-0 flex items-center gap-2 text-danger-text">
            <WarningCircleIcon className="size-4 shrink-0" />
            {t("noEncontrada", { codigo: decodeURIComponent(codigo) })}
          </p>
          <Button variant="outline" size="sm" render={<Link href="/inicio" />}>
            {t("volver")}
          </Button>
        </div>
      ) : (
        <EmptyState>{t("buscando", { codigo: decodeURIComponent(codigo) })}</EmptyState>
      )}
    </PageContainer>
  );
}
