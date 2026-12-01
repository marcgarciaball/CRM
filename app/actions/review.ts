"use server";

import { revalidatePath } from "next/cache";
import { run, type ActionState } from "@/lib/action";
import { asGuest } from "@/lib/db";
import { scheduleNoticeEmails } from "@/lib/email/flush";
import { toAppError } from "@/lib/errors";
import { oneOf, text, uuid } from "@/lib/form";
import { createReviewLink, isReviewToken, reviewDecide, revokeReviewLink } from "@/lib/services/review";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

// ── Propiedad del cliente ──────────────────────────────────────────────────
/** Crea un enlace y devuelve su ruta (`href`): solo se puede ver ahora, porque se guarda su hash. */
export const createReviewLinkAction: Action = async (_prev, fd) =>
  run(async (q) => {
    const token = await createReviewLink(q, uuid(fd, "client_id"), text(fd, "label", "para quién es", { required: true, max: 80 }));
    return { state: { ok: true, href: `/revision/${token}` } };
  });

export const revokeReviewLinkAction: Action = async (_prev, fd) =>
  run(async (q) => {
    await revokeReviewLink(q, uuid(fd, "client_id"), uuid(fd, "id"));
    return { state: { ok: true, notice: "Enlace revocado: ya no se puede abrir." } };
  });

// ── Quien abre el enlace (sin sesión) ──────────────────────────────────────
const DECISIONS = ["approve", "changes", "comment"] as const;
const DONE = { approve: "Validada. ¡Gracias!", changes: "Enviado: el equipo verá tus cambios.", comment: "Comentario enviado." };

export const reviewDecideAction: Action = async (_prev, fd) => {
  const token = String(fd.get("token") ?? "");
  try {
    if (!isReviewToken(token)) throw new Error("token");
    const decision = oneOf(fd, "decision", DECISIONS);
    await asGuest((q) => reviewDecide(q, token, {
      deliverable: uuid(fd, "deliverable"),
      revision: Number(fd.get("revision")),
      decision,
      name: text(fd, "name", "tu nombre", { required: true, max: 80 }),
      comment: text(fd, "comment", "el comentario", { max: 5000 }),
    }));
    revalidatePath(`/revision/${token}`);
    scheduleNoticeEmails();
    return { ok: true, notice: DONE[decision] };
  } catch (e) {
    if (e instanceof Error && e.message === "token") return { error: "Este enlace ya no es válido. Pide uno nuevo." };
    return { error: toAppError(e).message };
  }
};
