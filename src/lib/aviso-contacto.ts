import type { ContactoInput } from "@/lib/validations/contacto.schema";

// Avisa por mail (API HTTP de Resend) cada consulta de la landing. Sin
// RESEND_API_KEY o CONTACTO_EMAIL no hace nada. Nunca tira: la consulta ya
// quedo guardada en la base, un mail fallido no debe romper el formulario.
export async function avisarContacto(datos: Omit<ContactoInput, "sitio">) {
  const key = process.env.RESEND_API_KEY;
  const para = process.env.CONTACTO_EMAIL;
  if (!key || !para) return;
  const texto = Object.entries(datos)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACTO_REMITENTE || "Landing <onboarding@resend.dev>",
        to: [para],
        reply_to: datos.email,
        subject: `Consulta de ${datos.nombre}`,
        text: texto,
      }),
    });
    if (!res.ok) console.error("aviso_contacto_fallo", res.status);
  } catch {
    console.error("aviso_contacto_fallo");
  }
}
