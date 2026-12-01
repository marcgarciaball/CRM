import type { LocalDate } from "../dates";
import type { Q } from "../db/types";
import { AppError } from "../errors";
import type { IdeaEffort, IdeaPriority, IdeaStatus } from "../labels";
import { LIST_LIMIT, updateVersioned } from "./core";

export type Idea = {
  id: string; client_id: string; title: string; body: string;
  /** Fecha aproximada: día 1 del mes, o sin fecha. */
  target_month: LocalDate | null;
  /** Se muestra como «Tema» (Navidad, Reyes, Reseñas…). */
  target_label: string; status: IdeaStatus; priority: IdeaPriority; effort: IdeaEffort | null; version: number;
  created_by: string | null; created_by_name: string | null; created_at: Date; updated_at: Date;
};
export type IdeaInput = {
  title: string; body: string; target_month: LocalDate | null; target_label: string; priority: IdeaPriority; effort: IdeaEffort | null;
};

const IDEA_SELECT = `
  select i.id, i.client_id, i.title, i.body, i.target_month, i.target_label, i.status, i.priority, i.effort, i.version,
         i.created_by, p.display_name as created_by_name, i.created_at, i.updated_at
    from ideas i left join profiles p on p.id = i.created_by`;

export async function createIdea(q: Q, clientId: string, input: IdeaInput): Promise<string> {
  const [row] = await q<{ id: string }>(
    `insert into ideas (client_id, title, body, target_month, target_label, priority, effort)
     values ($1, $2, $3, $4, $5, $6, $7) returning id`,
    [clientId, input.title, input.body, input.target_month, input.target_label, input.priority, input.effort],
  );
  return row.id;
}

export async function getIdea(q: Q, id: string): Promise<Idea | null> {
  return (await q<Idea>(`${IDEA_SELECT} where i.id = $1`, [id]))[0] ?? null;
}

export async function updateIdea(q: Q, id: string, version: number | null, input: IdeaInput) {
  await updateVersioned(q, "ideas", id, version, {
    title: input.title, body: input.body, target_month: input.target_month, target_label: input.target_label,
    priority: input.priority, effort: input.effort,
  });
}

/** Pendiente, usada o descartada. Sin control de versión: es un solo clic y no pisa el texto. */
export async function setIdeaStatus(q: Q, id: string, status: IdeaStatus) {
  const rows = await q("update ideas set status = $2 where id = $1 returning id", [id, status]);
  if (rows.length === 0) throw new AppError("No se ha encontrado la idea.", "not_found");
}

/** Alta, media o baja. Como el estado: un solo clic, sin control de versión. */
export async function setIdeaPriority(q: Q, id: string, priority: IdeaPriority) {
  const rows = await q("update ideas set priority = $2 where id = $1 returning id", [id, priority]);
  if (rows.length === 0) throw new AppError("No se ha encontrado la idea.", "not_found");
}

export type IdeaFilters = { client: string; status?: IdeaStatus | "all"; search?: string; priority?: IdeaPriority; theme?: string };

/** Por defecto solo las pendientes. Pendientes primero; dentro, la fecha más cercana primero y las que no tienen, al final. */
export function listIdeas(q: Q, f: IdeaFilters): Promise<Idea[]> {
  const status = f.status ?? "open";
  return q<Idea>(
    `${IDEA_SELECT}
      where i.client_id = $1
        and ($2::text = 'all' or i.status = $2)
        and ($3::text is null or position(lower($3) in lower(i.title)) > 0 or position(lower($3) in lower(i.body)) > 0)
        and ($4::text is null or i.priority = $4)
        and ($5::text is null or i.target_label = $5)
      order by (i.status = 'open') desc, i.target_month asc nulls last, i.created_at desc
      limit ${LIST_LIMIT}`,
    [f.client, status, f.search?.trim() || null, f.priority ?? null, f.theme ?? null],
  );
}

/** El mes de la idea ya ha pasado (anterior al mes de `today`). */
export const isPastMonth = (targetMonth: LocalDate | null, today: LocalDate): boolean =>
  targetMonth !== null && targetMonth.slice(0, 7) < today.slice(0, 7);

/** Temas ya usados en el cliente, para el filtro y para sugerirlos al escribir. */
export async function listThemes(q: Q, clientId: string): Promise<string[]> {
  const rows = await q<{ t: string }>(
    "select distinct target_label as t from ideas where client_id = $1 and target_label <> '' order by 1 limit 100", [clientId],
  );
  return rows.map((r) => r.t);
}

export type IdeaGroupKey = "late" | "now" | "next" | "later" | "none";
export type IdeaGroup = { key: IdeaGroupKey; ideas: Idea[] };

const GROUP_ORDER: IdeaGroupKey[] = ["late", "now", "next", "later", "none"];
const PRIORITY_RANK: Record<IdeaPriority, number> = { high: 0, medium: 1, low: 2 };

/** Mes siguiente a `YYYY-MM`. */
const nextMonth = (ym: string): string => {
  const [y, m] = ym.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

/**
 * Grupos por urgencia del mes respecto a hoy: atrasadas, este mes, el próximo, más adelante y sin fecha (sin grupos
 * vacíos). Dentro de cada grupo, prioridad alta primero; después el mes más cercano y la idea más reciente.
 */
export function groupIdeas(ideas: Idea[], today: LocalDate): IdeaGroup[] {
  const now = today.slice(0, 7);
  const next = nextMonth(now);
  const keyOf = (i: Idea): IdeaGroupKey => {
    if (!i.target_month) return "none";
    const ym = i.target_month.slice(0, 7);
    return ym < now ? "late" : ym === now ? "now" : ym === next ? "next" : "later";
  };
  const sorted = [...ideas].sort((a, b) =>
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
    || (a.target_month ?? "").localeCompare(b.target_month ?? "")
    || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return GROUP_ORDER
    .map((key) => ({ key, ideas: sorted.filter((i) => keyOf(i) === key) }))
    .filter((g) => g.ideas.length > 0);
}
