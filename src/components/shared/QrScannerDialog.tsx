"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CameraSlashIcon } from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { codigoDeQr } from "@/lib/etiqueta-codigo";
import "./qr-lector.css";

type Falla = "permiso" | "sinCamara" | "inseguro" | "otra";
// Donde quedo el QR en el cuadro (coordenadas del lienzo) y si era una etiqueta nuestra.
type Marca = { w: number; h: number; puntos: string; codigo: string | null };

// Cuanto se ve el recuadro sobre el QR antes de abrir la ficha.
const PAUSA_ENCONTRADO = 650;

/** Lector de QR de las etiquetas: pide la camara, lee y abre la ficha de la pieza. */
export function QrScannerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("header.qr");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {/* Se monta solo abierto: al cerrar se desmonta y apaga la camara. */}
        {open && <Visor onOpenChange={onOpenChange} />}
      </DialogContent>
    </Dialog>
  );
}

// onOpenChange tiene que ser estable (un setState): si cambia, la camara se reinicia.
function Visor({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("header.qr");
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [falla, setFalla] = useState<Falla | null>(null);
  const [marca, setMarca] = useState<Marca | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let vivo = true;

    async function arrancar() {
      // getUserMedia solo existe en HTTPS (o localhost).
      if (!navigator.mediaDevices?.getUserMedia) return setFalla("inseguro");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch (err) {
        const nombre = err instanceof DOMException ? err.name : "";
        return setFalla(nombre === "NotAllowedError" || nombre === "SecurityError" ? "permiso" : nombre === "NotFoundError" || nombre === "OverconstrainedError" ? "sinCamara" : "otra");
      }
      if (!vivo || !video.current) return stream.getTracks().forEach((tr) => tr.stop());
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});

      // El decodificador se baja recien aca: no pesa en el resto de la app.
      const { default: jsQR } = await import("jsqr");
      const lienzo = document.createElement("canvas");
      const ctx = lienzo.getContext("2d", { willReadFrequently: true });
      const leer = () => {
        const v = video.current;
        if (!vivo || !v || !ctx) return;
        if (v.readyState >= v.HAVE_ENOUGH_DATA && v.videoWidth) {
          // Basta con 640 px de ancho para un QR que ocupa parte del cuadro.
          const k = Math.min(1, 640 / v.videoWidth);
          lienzo.width = Math.round(v.videoWidth * k);
          lienzo.height = Math.round(v.videoHeight * k);
          ctx.drawImage(v, 0, 0, lienzo.width, lienzo.height);
          const qr = jsQR(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height, { inversionAttempts: "dontInvert" });
          if (qr?.data) {
            const codigo = codigoDeQr(qr.data);
            const { topLeftCorner: a, topRightCorner: b, bottomRightCorner: c, bottomLeftCorner: d } = qr.location;
            const puntos = [a, b, c, d].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
            setMarca({ w: lienzo.width, h: lienzo.height, puntos, codigo });
            if (codigo) {
              // Como la camara del celular: el recuadro se ajusta al QR, vibra y recien ahi abre.
              vivo = false;
              navigator.vibrate?.(40);
              timer = window.setTimeout(() => {
                onOpenChange(false);
                router.push(`/ficha/${encodeURIComponent(codigo)}`);
              }, PAUSA_ENCONTRADO);
              return;
            }
          }
        }
        timer = window.setTimeout(leer, 150);
      };
      leer();
    }

    void arrancar();
    return () => {
      vivo = false;
      window.clearTimeout(timer);
      // Si se cierra durante la pausa de "encontrado", no navega.
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [onOpenChange, router]);

  const encontrado = marca?.codigo ?? null;

  if (falla) {
    return (
      <div role="alert" className="flex flex-col items-center gap-2 rounded-md bg-surface-inset px-4 py-8 text-center text-[13.5px]">
        <CameraSlashIcon className="size-6 text-text-muted" />
        <p className="m-0 max-w-[36ch]">{t(`falla.${falla}`)}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="qr-visor" data-encontrado={encontrado ? "" : undefined}>
        <video ref={video} muted playsInline className="block aspect-square w-full object-cover" />
        {/* Esquinas de apuntar: solo guia, se lee el cuadro entero. */}
        <svg aria-hidden="true" className="qr-mira" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M18 30V18h12M70 18h12v12M82 70v12H70M30 82H18V70" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* El recuadro sobre el QR, en sus coordenadas: slice recorta igual que object-cover. */}
        {marca && (
          <svg aria-hidden="true" className="qr-marca-capa" viewBox={`0 0 ${marca.w} ${marca.h}`} preserveAspectRatio="xMidYMid slice">
            <polygon
              key={marca.codigo ? "ok" : "ajeno"}
              className="qr-marca"
              data-ajeno={marca.codigo ? undefined : ""}
              points={marca.puntos}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
      </div>
      <p aria-live="polite" className="m-0 min-h-[2lh] text-[13px] text-text-muted">
        {encontrado ? (
          <>
            <strong className="font-semibold text-foreground tabular-nums">{t("encontrado", { codigo: encontrado })}</strong>
            <br />
            {t("abriendo")}
          </>
        ) : marca ? (
          t("ajeno")
        ) : (
          t("apuntando")
        )}
      </p>
    </div>
  );
}
