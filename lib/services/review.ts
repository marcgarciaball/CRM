import { createHash, randomBytes } from "node:crypto";
import type { Q } from "../db/types";
import { AppError } from "../errors";
import type { Channel, CreativeFormat, DeliverableStatus } from "../labels";

/** Días que vale un enlace de revisión. Pasado ese tiempo se crea otro. */
export const REVIEW_LINK_DAYS = 30;

export type ReviewLink = { id: string; label: string; created_at: Date; expires_at: Date; revoked_at: Date | null; last_used_at: Date | null; created_by_name: string | null };

/** Crea un enlace para el cliente y devuelve el token en claro: solo se ve esta vez (se guarda su hash). */
export async function createReviewLink(q: Q, clientId: string, label: string): Promise<string> {
  const name = label.trim();
  if (name.length < 1 || name.length > 80) throw new AppError("Escribe para quién es el enlace (máximo 80 caracteres).");
  const token = randomBytes(24).toString("base64url");
  await q(
    `insert into review_links (client_id, token_hash, label, expires_at)
     values ($1, encode(sha256(convert_to($2, 'UTF8')), 'hex'), $3, now() + make_interval(days => $4))`,
    [clientId, token, name, REVIEW_LINK_DAYS],
  );
  return token;
}

/** Enlaces vigentes y recientes del cliente (la Propiedad; al resto, RLS no le devuelve nada). */
export function listReviewLinks(q: Q, clientId: string): Promise<ReviewLink[]> {
  return q<ReviewLink>(
    `select l.id, l.label, l.created_at, l.expires_at, l.revoked_at, l.last_used_at, p.display_name as created_by_name
       from review_links l left join profiles p on p.id = l.created_by
      where l.client_id = $1 and l.revoked_at is null and l.expires_at > now()
      order by l.created_at desc`,
    [clientId],
  );
}

export async function revokeReviewLink(q: Q, clientId: string, id: string): Promise<void> {
  const rows = await q("update review_links set revoked_at = now() where id = $1 and client_id = $2 and revoked_at is null returning id", [id, clientId]);
  if (rows.length === 0) throw new AppError("Ese enlace no existe o ya estaba revocado.", "not_found");
}

/** El enlace en claro tiene este aspecto; cualquier otra cosa ni se consulta. */
export const isReviewToken = (t: string) => /^[A-Za-z0-9_-]{32}$/.test(t);
/** Hash del token, igual que el de la base de datos (solo para tests y diagnósticos). */
export const hashToken = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");

// ── Lado de quien revisa (sin sesión) ──────────────────────────────────────────
export type ReviewOpen = { client_id: string; client_name: string; label: string; expires_at: Date };
export type ReviewPiece = {
  id: string; title: string; channel: Channel; status: DeliverableStatus; formats: string; creative_format: CreativeFormat | null;
  copy: string; copy_in: string; inspo: string; planned_date: string | null; revision: number; campaign_name: string | null;
  approved_by_guest: string | null; approver_name: string | null; approved_at: Date | null;
};
export type ReviewAsset = { id: string; deliverable_id: string; kind: "image" | "video"; file_name: string; sort_order: number };
export type ReviewComment = { deliverable_id: string; author: string; guest: boolean; body: string; created_at: Date };
export type ReviewDecision = "approve" | "changes" | "comment";

export async function openReview(q: Q, token: string): Promise<ReviewOpen | null> {
  if (!isReviewToken(token)) return null;
  const [row] = await q<ReviewOpen>("select * from review_open($1)", [token]);
  return row ?? null;
}

export async function reviewData(q: Q, token: string) {
  const [pieces, assets, comments] = await Promise.all([
    q<ReviewPiece>("select * from review_pieces($1)", [token]),
    q<ReviewAsset>("select * from review_assets($1)", [token]),
    q<ReviewComment>("select * from review_comments($1)", [token]),
  ]);
  return { pieces, assets, comments };
}

export async function reviewAsset(q: Q, token: string, assetId: string) {
  if (!isReviewToken(token)) return null;
  const [row] = await q<{ storage_path: string; mime_type: string; file_name: string }>("select * from review_asset($1, $2)", [token, assetId]);
  return row ?? null;
}

export async function reviewDecide(q: Q, token: string, i: { deliverable: string; revision: number; decision: ReviewDecision; name: string; comment: string }) {
  if (!isReviewToken(token)) throw new AppError("Este enlace ya no es válido. Pide uno nuevo.");
  await q("select review_decide($1, $2, $3, $4, $5, $6)", [token, i.deliverable, i.revision, i.decision, i.name, i.comment]);
}
