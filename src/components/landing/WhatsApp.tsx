"use client";

import { useTranslations } from "next-intl";
import { WhatsappLogoIcon } from "@phosphor-icons/react";

/** Numero en formato internacional, solo digitos (ej. 5491122334455). */
const NUMERO = (process.env.NEXT_PUBLIC_WHATSAPP ?? "").replace(/\D/g, "");

/** Link a WhatsApp con el mensaje precargado; sin numero configurado, lleva al formulario. */
export function useWhatsAppHref() {
  const t = useTranslations("pages.landing.whatsapp");
  return NUMERO ? `https://wa.me/${NUMERO}?text=${encodeURIComponent(t("mensaje"))}` : "#contacto";
}

export function WhatsAppButton({ className = "", tinta = false }: { className?: string; tinta?: boolean }) {
  const t = useTranslations("pages.landing.whatsapp");
  const href = useWhatsAppHref();
  return (
    <a
      href={href}
      {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
      className={`landing-btn landing-btn-solid ${tinta ? "landing-btn-tinta" : ""} ${className}`}
    >
      <WhatsappLogoIcon weight="fill" className="size-5" />
      {t("cta")}
    </a>
  );
}

/** Boton fijo en celular: el contacto queda siempre a mano al bajar. */
export function WhatsAppFlotante() {
  return (
    <div className="fixed right-4 bottom-4 z-10 md:hidden">
      <WhatsAppButton />
    </div>
  );
}
