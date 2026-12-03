"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Header } from "@/components/shared/Header";
import { Sidebar } from "@/components/shared/Sidebar";
import { BreadcrumbsProvider } from "@/components/shared/Breadcrumbs";
import { getSession } from "@/lib/session";

// "/" es la landing publica; el panel arranca en /inicio.
const PUBLIC_ROUTES = ["/", "/login", "/registro"];
// Con sesion pero sin sidebar ni topbar (pantalla de monitoreo para dejar a la vista).
const SIN_MARCO = ["/monitoreo", "/etiquetas"];

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [autenticado, setAutenticado] = useState(false);

  const esRutaPublica = pathname ? PUBLIC_ROUTES.includes(pathname) : false;

  useEffect(() => {
    if (esRutaPublica) return;
    const session = getSession();
    if (!session) {
      // Volver despues del login a donde iba (por ejemplo, el QR de una etiqueta).
      router.replace(`/login?volver=${encodeURIComponent(pathname ?? "/inicio")}`);
      return;
    }
    void Promise.resolve().then(() => setAutenticado(true));
  }, [esRutaPublica, pathname, router]);

  if (esRutaPublica) {
    return <>{children}</>;
  }

  if (!autenticado) {
    return null;
  }

  if (pathname && SIN_MARCO.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return <main className="flex min-h-dvh min-w-0 flex-col">{children}</main>;
  }

  // Desde md: sidebar fija de 208px + columna de contenido con topbar pegajosa.
  // En el celular, una sola columna y la navegacion en el menu del Header.
  return (
    <BreadcrumbsProvider>
      <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] md:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
        <Sidebar />
        <div className="flex min-w-0 flex-col">
          <Header />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        </div>
      </div>
    </BreadcrumbsProvider>
  );
}
