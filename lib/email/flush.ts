import "server-only";
import { after } from "next/server";
import { getDriver, isDemo } from "../db";
import { siteUrl } from "../site";
import { sendNoticeEmails } from "./notices";
import { resendSender } from "./send";

/**
 * Tras un cambio, manda por email las novedades pendientes, cuando la respuesta ya ha salido (no la retrasa).
 * Sin Resend configurado o en la demo, no hace nada.
 */
export function scheduleNoticeEmails(): void {
  const send = resendSender();
  if (!send || isDemo()) return;
  after(async () => {
    await sendNoticeEmails(await getDriver(), send, siteUrl());
  });
}
