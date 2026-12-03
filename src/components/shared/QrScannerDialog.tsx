"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CameraSlashIcon } from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { codigoDeQr } from "@/lib/etiqueta-codigo";

type Falla = "permiso" | "sinCamara" | "inseguro" | "otra";

/** Lector de QR de las etiquetas: pide la camara, lee y abre el lote o la clonacion. */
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
  const [ajeno, setAjeno] = useState(false);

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
            if (codigo) {
              vivo = false;
              onOpenChange(false);
              router.push(`/e/${encodeURIComponent(codigo)}`);
              return;
            }
            setAjeno(true);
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
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [onOpenChange, router]);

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
      <div className="relative overflow-hidden rounded-md bg-black">
        <video ref={video} muted playsInline className="block aspect-square w-full object-cover" />
        {/* Marco de apuntar: solo guia, se lee el cuadro entero. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-md border-2 border-white/80 shadow-[0_0_0_100vmax_rgb(0_0_0/0.35)]" />
      </div>
      <p aria-live="polite" className="m-0 min-h-[1lh] text-[13px] text-text-muted">
        {ajeno ? t("ajeno") : t("apuntando")}
      </p>
    </div>
  );
}
