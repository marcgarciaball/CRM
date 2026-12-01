import { NextResponse, type NextRequest } from "next/server";
import { getDriver } from "@/lib/db";
import { sendDigests, sendNoticeEmails } from "@/lib/email/notices";
import { resendSender } from "@/lib/email/send";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Cron diario de Vercel (vercel.json): el resumen de la mañana y, de paso, las novedades que no se hayan enviado.
 * Vercel manda `Authorization: Bearer <CRON_SECRET>`; sin ese secreto configurado, la ruta no hace nada.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const send = resendSender();
  if (!send) return NextResponse.json({ skipped: "Falta RESEND_API_KEY o EMAIL_FROM" });
  const driver = await getDriver();
  const notices = await sendNoticeEmails(driver, send, siteUrl());
  const digests = await sendDigests(driver, send, siteUrl());
  return NextResponse.json({ notices, digests });
}
