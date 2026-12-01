import "server-only";

export type Email = { to: string; subject: string; html: string; text: string };
export type Sender = (e: Email) => Promise<void>;

/**
 * Envío por Resend (API HTTP, sin dependencias). Sin `RESEND_API_KEY` o sin `EMAIL_FROM` no se envía nada:
 * los avisos siguen viéndose en Novedades.
 */
export function resendSender(): Sender | null {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return null;
  return async (e) => {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [e.to], subject: e.subject, html: e.html, text: e.text }),
    });
    if (!res.ok) throw new Error(`Resend respondió ${res.status}: ${(await res.text()).slice(0, 300)}`);
  };
}
