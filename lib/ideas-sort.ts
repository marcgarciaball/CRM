import type { IdeaEffort, IdeaPriority } from "./labels";
import type { Idea } from "./services/ideas";

/** Orden de la tabla de ideas (sin dependencias de servidor: la usa la tabla en el navegador). */
export type IdeaSortKey = "priority" | "title" | "theme" | "month" | "effort" | "status";
export type SortDir = "asc" | "desc";

const PRIORITY_RANK: Record<IdeaPriority, number> = { high: 0, medium: 1, low: 2 };
const EFFORT_RANK: Record<IdeaEffort, number> = { low: 0, medium: 1, high: 2 };
const STATUS_RANK: Record<Idea["status"], number> = { open: 0, used: 1, discarded: 2 };

const VALUE: Record<IdeaSortKey, (i: Idea) => string | number | null> = {
  priority: (i) => PRIORITY_RANK[i.priority],
  title: (i) => i.title,
  theme: (i) => i.target_label || null,
  month: (i) => i.target_month,
  effort: (i) => (i.effort ? EFFORT_RANK[i.effort] : null),
  status: (i) => STATUS_RANK[i.status],
};

const compare = (a: string | number, b: string | number) =>
  typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "es", { sensitivity: "base", numeric: true });

/**
 * Ordena por una columna. Lo que no tiene dato (sin fecha, sin tema, sin esfuerzo) va siempre al final. A igualdad:
 * prioridad alta primero, después el mes más cercano y el título.
 */
export function sortIdeas(ideas: Idea[], key: IdeaSortKey, dir: SortDir): Idea[] {
  const value = VALUE[key];
  const sign = dir === "asc" ? 1 : -1;
  return [...ideas].sort((a, b) => {
    const va = value(a), vb = value(b);
    if (va === null || vb === null) {
      if (va !== vb) return va === null ? 1 : -1;
    } else {
      const c = compare(va, vb) * sign;
      if (c) return c;
    }
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      || (a.target_month ?? "9999").localeCompare(b.target_month ?? "9999")
      || compare(a.title, b.title);
  });
}
