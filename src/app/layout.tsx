import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { AuthGate } from "@/components/shared/AuthGate";
import { LocaleProvider } from "@/components/shared/LocaleProvider";
import { Toaster } from "@/components/ui/sonner";

// Archivo variable con el eje de ancho: la misma letra que la landing; los
// titulos van ensanchados (font-stretch, ver globals.css).
const archivo = Archivo({
  variable: "--font-brand",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: "Kallampa",
  description: "Gestión de cultivos de hongos",
};

// `data-theme` elige el bloque de tokens de src/styles/kallampa/tokens.css.
// Hoy hay un solo tema (claro, el de la landing); para sumar otro, definir sus primitivos bajo
// `[data-theme="<nombre>"]` y cambiar este atributo.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" data-theme="kallampa-chapa" className={`${archivo.variable} h-full`}>
      <body className="min-h-full">
        <LocaleProvider>
          <AuthGate>{children}</AuthGate>
          <Toaster />
        </LocaleProvider>
      </body>
    </html>
  );
}
