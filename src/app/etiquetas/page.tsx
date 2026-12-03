"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { ArrowLeftIcon, PrinterIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/kallampa/Field";
import { EmptyState, PageContainer, PageHeader } from "@/components/kallampa/PageHeader";
import { POR_HOJA, codigosDe, hojasDeEtiquetas, partesCodigo, urlEtiqueta } from "@/lib/etiqueta-codigo";
import "./etiquetas.css";

/** Hoja A4 de etiquetas autoadhesivas (3 × 8 de 70 × 37 mm) con QR y codigo. */
export default function EtiquetasPage() {
  const t = useTranslations("pages.etiquetas");
  return (
    <Suspense
      fallback={
        <PageContainer>
          <EmptyState>{t("cargando")}</EmptyState>
        </PageContainer>
      }
    >
      <HojaEtiquetas />
    </Suspense>
  );
}

function HojaEtiquetas() {
  const t = useTranslations("pages.etiquetas");
  const router = useRouter();
  const codigos = codigosDe(useSearchParams().get("codigos"));
  const clave = codigos.join(",");
  const [desde, setDesde] = useState(1);
  const [qrs, setQrs] = useState<Record<string, string>>({});

  useEffect(() => {
    let vigente = true;
    const lista = clave ? clave.split(",") : [];
    // Correccion de errores Q: la etiqueta vive en una camara humeda y se ensucia.
    Promise.all(
      lista.map(async (c) => [c, await QRCode.toString(urlEtiqueta(window.location.origin, c), { type: "svg", margin: 0, errorCorrectionLevel: "Q" })] as const)
    ).then((pares) => vigente && setQrs(Object.fromEntries(pares)));
    return () => {
      vigente = false;
    };
  }, [clave]);

  const hojas = hojasDeEtiquetas(codigos, desde);
  const listo = codigos.every((c) => qrs[c]);

  return (
    <div className="etq-pantalla">
      <PageContainer className="etq-controles">
        <PageHeader
          title={t("title")}
          subtitle={t("subtitle", { count: codigos.length, hojas: hojas.length })}
          actions={
            <>
              <Button variant="outline" onClick={() => router.back()}>
                <ArrowLeftIcon /> {t("volver")}
              </Button>
              <Button onClick={() => window.print()} disabled={!codigos.length || !listo}>
                <PrinterIcon /> {t("imprimir")}
              </Button>
            </>
          }
        />
        {codigos.length > 0 && (
          <Field label={t("desde")} hint={t("desdeHint", { max: POR_HOJA })} className="max-w-60">
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={POR_HOJA}
              value={desde}
              onChange={(e) => setDesde(Number(e.target.value) || 1)}
            />
          </Field>
        )}
        {!codigos.length && <EmptyState>{t("vacia")}</EmptyState>}
      </PageContainer>

      {hojas.map((hoja, h) => (
        <section key={h} className="etq-hoja" aria-label={t("hoja", { n: h + 1 })}>
          {hoja.map((codigo, i) => {
            if (!codigo) return <div key={`v${i}`} className="etq" aria-hidden="true" />;
            const [lote, pieza] = partesCodigo(codigo);
            return (
              <div key={codigo} className="etq">
                <div className="etq-qr" dangerouslySetInnerHTML={{ __html: qrs[codigo] ?? "" }} />
                <div className="etq-texto">
                  <span className="etq-lote">{lote}</span>
                  <span className="etq-pieza">{pieza}</span>
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
