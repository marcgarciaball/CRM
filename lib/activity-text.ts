import { formatDate } from "./dates";
import { DELIVERABLE_STATUS_LABEL, FORMER_MEMBER, TASK_STATUS_LABEL, personName } from "./labels";
import type { Activity, EntityType } from "./services/core";
import type { Notice } from "./services/inbox";

const MATERIAL_REASON: Record<string, string> = {
  material_added: "se añadió el material con aprobación",
  material_removed: "se quitó el material con aprobación",
  material_approval_flag: "cambió si requiere aprobación el material",
  material_url_changed: "cambió la URL del material",
  material_marked_updated: "se marcó como actualizado el material",
};

const CREATIVE_REASON: Record<string, string> = {
  asset_added: "se subió a la creatividad final el archivo",
  asset_removed: "se quitó de la creatividad final el archivo",
};

export function describeActivity(a: Pick<Activity, "action" | "detail"> & Partial<Activity>, type: EntityType, people: Map<string, string>): string {
  const d = a.detail;
  const status = (s: unknown) => (type === "task" ? TASK_STATUS_LABEL : DELIVERABLE_STATUS_LABEL)[s as never] ?? String(s);
  // Sin lista de personas (novedades) no se sabe quién es; con ella, quien no está es un antiguo miembro.
  const person = (v: unknown) => (v ? people.get(String(v)) ?? (people.size > 0 ? FORMER_MEMBER.toLowerCase() : "otra persona") : "nadie");
  const date = (v: unknown) => (v ? formatDate(String(v)) : "sin fecha");
  switch (a.action) {
    case "created": return "creó el registro";
    case "status": return `cambió el estado: ${status(d.from)} → ${status(d.to)}${d.revision ? ` (revisión ${d.revision})` : ""}`;
    case "copy_changed": return `cambió el copy (revisión ${d.revision})`;
    case "material_changed": return `nueva revisión: ${MATERIAL_REASON[String(d.reason)] ?? "cambió un material"} «${d.resource}»`;
    case "creative_changed": return `nueva revisión: ${CREATIVE_REASON[String(d.reason)] ?? "cambió la creatividad final"} «${d.file}»`;
    case "planned_date": return `cambió la fecha prevista: ${date(d.from)} → ${date(d.to)}`;
    case "due_date": return `cambió la fecha límite: ${date(d.from)} → ${date(d.to)}`;
    case "owner": case "assignee": return `cambió la persona responsable: ${person(d.from)} → ${person(d.to)}`;
    case "campaign": return "cambió la campaña";
    case "archived": return "archivó el registro";
    case "restored": return "recuperó el registro del archivo";
    default: return a.action;
  }
}

/** Una línea de Novedades (y de los emails de aviso): «Sara te asignó esta tarea», «Maite (cliente) cambió el estado…». */
export function noticeText(n: Notice): string {
  const who = personName(n.actor_id, n.actor, "Alguien");
  if (n.action === "comment") return `${who} comentó: «${n.detail.body}»`;
  if (n.type === "task" && n.action === "created") return `${who} te asignó esta tarea`;
  if (n.action === "assignee") return `${who} te asignó esta tarea`;
  if (n.type === "deliverable" && n.action === "status" && n.detail.to === "in_review") return `${who} pide revisión`;
  return `${who} ${describeActivity({ id: "", action: n.action, detail: n.detail, created_at: n.created_at, actor_id: n.actor_id, actor_name: n.actor }, n.type, new Map())}`;
}
