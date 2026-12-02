import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";
import { ARTE_LANDING } from "@/components/landing/figura/arte";

export const metadata: Metadata = {
  title: "Kallampa · Automatización del clima para cultivos",
  description:
    "Automatizamos humedad, temperatura, CO₂, extracción, riego e iluminación de cultivos bajo techo. Lo instalamos y lo ajustamos con vos.",
};

// Landing publica. El panel (lista de lotes) vive en /lotes.
export default function Home() {
  return <Landing arte={ARTE_LANDING} />;
}
