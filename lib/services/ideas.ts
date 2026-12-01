import type { LocalDate } from "../dates";
import type { Q } from "../db/types";
import { AppError } from "../errors";
import type { IdeaStatus } from "../labels";
import { LIST_LIMIT, updateVersioned } from "./core";

export type Idea = {
  id: string; client_id: string; title: string; body: string;
  /** Fecha aproximada: día 1 del mes, o sin fecha. */
  target_month: LocalDate | null; target_label: string; status: IdeaStatus; version: number;
  created_by: string | null; created_by_name: string | null; created_at: Date; updated_at: Date;
};
export type IdeaInput = { title: string; body: string; target_month: LocalDate | null; target_label: string };

const IDEA_SELECT = `
  select i.id, i.client_id, i.title, i.body, i.target_month, i.target_label, i.status, i.version,
         i.created_by, p.display_name as created_by_name, i.created_at, i.updated_at
    from ideas i left join profiles p on p.id = i.created_by`;

export async function createIdea(q: Q, clientId: string, input: IdeaInput): Promise<string> {
  const [row] = await q<{ id: string }>(
    "insert into ideas (client_id, title, body, target_month, target_label) values ($1, $2, $3, $4, $5) returning id",
    [clientId, input.title, input.body, input.target_month, input.target_label],
  );
  return row.id;
}

export async function getIdea(q: Q, id: string): Promise<Idea | null> {
  return (await q<Idea>(`${IDEA_SELECT} where i.id = $1`, [id]))[0] ?? null;
}

export async function updateIdea(q: Q, id: string, version: number | null, input: IdeaInput) {
  await updateVersioned(q, "ideas", id, version, {
    title: input.title, body: input.body, target_month: input.target_month, target_label: input.target_label,
  });
}

/** Pendiente, usada o descartada. Sin control de versión: es un solo clic y no pisa el texto. */
export async function setIdeaStatus(q: Q, id: string, status: IdeaStatus) {
  const rows = await q("update ideas set status = $2 where id = $1 returning id", [id, status]);
  if (rows.length === 0) throw new AppError("No se ha encontrado la idea.", "not_found");
}

export type IdeaFilters = { client: string; status?: IdeaStatus | "all"; search?: string };

/** Por defecto solo las pendientes. Pendientes primero; dentro, la fecha más cercana primero y las que no tienen, al final. */
export function listIdeas(q: Q, f: IdeaFilters): Promise<Idea[]> {
  const status = f.status ?? "open";
  return q<Idea>(
    `${IDEA_SELECT}
      where i.client_id = $1
        and ($2::text = 'all' or i.status = $2)
        and ($3::text is null or position(lower($3) in lower(i.title)) > 0 or position(lower($3) in lower(i.body)) > 0)
      order by (i.status = 'open') desc, i.target_month asc nulls last, i.created_at desc
      limit ${LIST_LIMIT}`,
    [f.client, status, f.search?.trim() || null],
  );
}

/** El mes de la idea ya ha pasado (anterior al mes de `today`). */
export const isPastMonth = (targetMonth: LocalDate | null, today: LocalDate): boolean =>
  targetMonth !== null && targetMonth.slice(0, 7) < today.slice(0, 7);
