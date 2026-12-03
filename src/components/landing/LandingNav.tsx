"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { SignInIcon, SquaresFourIcon } from "@phosphor-icons/react";
import { getSession } from "@/lib/session";
import { Logo } from "@/components/kallampa/Logo";

export function LandingNav() {
  const t = useTranslations("pages.landing.nav");
  // Con sesion guardada, el boton lleva directo al panel en vez de al login.
  const [conSesion, setConSesion] = useState(false);
  useEffect(() => {
    void Promise.resolve().then(() => setConSesion(!!getSession()));
  }, []);

  return (
    <nav
      aria-label={t("menu")}
      className="landing-wrap relative z-[2] flex items-center gap-6 py-4 text-[var(--l-tinta)] [--color-accent:var(--l-rele)] [--color-neutral-600:var(--l-acero)] [--color-text:var(--l-tinta)]"
    >
      <Link href="/" className="mr-auto no-underline!" aria-label="Kallampa">
        <Logo size={30} animated />
      </Link>
      <div className="hidden items-center gap-5 text-[14.5px] font-medium md:flex">
        {(["control", "cultivos", "como", "panelSeccion", "contacto"] as const).map((k) => (
          <a key={k} href={`#${k === "panelSeccion" ? "panel" : k}`} className="no-underline! hover:underline!">
            {t(k)}
          </a>
        ))}
      </div>
      {conSesion ? (
        <Link href="/inicio" className="landing-btn">
          <SquaresFourIcon className="size-[15px]" /> {t("panel")}
        </Link>
      ) : (
        <Link href="/login" className="landing-btn">
          <SignInIcon className="size-[15px]" /> {t("login")}
        </Link>
      )}
    </nav>
  );
}
