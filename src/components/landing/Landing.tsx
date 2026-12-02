"use client";

import "./landing.css";
import type { ArteLanding } from "./figura/arte";
import { LandingNav } from "./LandingNav";
import { Hero } from "./Hero";
import { Cultivos } from "./Cultivos";
import { Proceso } from "./Proceso";
import { Software } from "./Software";
import { ContactSection } from "./ContactSection";
import { LandingFooter } from "./LandingFooter";
import { WhatsAppFlotante } from "./WhatsApp";

/**
 * Landing publica: vende la automatizacion del clima de cultivos (contacto por
 * WhatsApp) alrededor de un invernadero en corte que se maneja con seis llaves,
 * y presenta Kallampa como el panel que viene con la instalacion.
 */
export function Landing({ arte }: { arte: ArteLanding }) {
  return (
    <div className="landing pb-20 md:pb-0">
      <LandingNav />
      <Hero arte={arte} />
      <Cultivos />
      <Proceso />
      <Software />
      <ContactSection />
      <LandingFooter />
      <WhatsAppFlotante />
    </div>
  );
}
