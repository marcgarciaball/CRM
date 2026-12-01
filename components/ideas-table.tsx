"use client";

import { useMemo, useState, type ReactNode } from "react";
import { EffortTag, IdeaStatusButtons, PriorityDot } from "@/components/idea-fields";
import { Modal } from "@/components/modal";
import { Badge } from "@/components/ui";
import { formatMonth } from "@/lib/dates";
import { sortIdeas, type IdeaSortKey, type SortDir } from "@/lib/ideas-sort";
import { IDEA_PRIORITY_LABEL, IDEA_STATUS_LABEL } from "@/lib/labels";
import type { Idea } from "@/lib/services/ideas";

const TH = "border-b-2 border-ink px-2 py-1.5 text-left font-mono text-[11px] font-medium text-muted uppercase whitespace-nowrap";
const TD = "border-b border-line px-2 py-1.5 align-middle";

/**
 * Ideas en una tabla que se ordena pinchando el encabezado de cada columna (otra vez: al revés). Por defecto, por
 * fecha: lo más urgente arriba. Pinchar una idea la abre en una ventana con `panels[id]`.
 */
export function IdeasTable({ ideas, panels, readOnly, thisMonth }: {
  ideas: Idea[]; panels: Record<string, ReactNode>; readOnly: boolean; thisMonth: string;
}) {
  const [sort, setSort] = useState<{ key: IdeaSortKey; dir: SortDir }>({ key: "month", dir: "asc" });
  const rows = useMemo(() => sortIdeas(ideas, sort.key, sort.dir), [ideas, sort]);
  const showStatus = ideas.some((i) => i.status !== "open");

  const columns: { key: IdeaSortKey; label: string; className?: string }[] = [
    { key: "priority", label: "Prioridad", className: "w-24" },
    { key: "title", label: "Idea" },
    { key: "theme", label: "Tema" },
    { key: "month", label: "Para cuándo" },
    { key: "effort", label: "Esfuerzo" },
    ...(showStatus ? [{ key: "status" as const, label: "Estado" }] : []),
  ];
  const toggle = (key: IdeaSortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse">
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort.key === c.key;
              return (
                <th key={c.key} className={`${TH} ${c.className ?? ""}`} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => toggle(c.key)} className={`inline-flex items-center gap-1 uppercase hover:text-ink ${active ? "text-ink" : ""}`}>
                    {c.label}
                    <span aria-hidden className={active ? "" : "opacity-30"}>{active ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}</span>
                  </button>
                </th>
              );
            })}
            {!readOnly && <th className={TH}><span className="sr-only">Acciones</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => {
            const ym = i.target_month?.slice(0, 7);
            const late = i.status === "open" && !!ym && ym < thisMonth;
            return (
              <tr key={i.id} className="hover:bg-subtle">
                <td className={`${TD} text-sm whitespace-nowrap`}>
                  <span className="inline-flex items-center gap-1.5"><PriorityDot priority={i.priority} /> {IDEA_PRIORITY_LABEL[i.priority]}</span>
                </td>
                <td className={`${TD} min-w-64`}>
                  <Modal title={i.title} wide triggerClassName="cursor-pointer text-left font-medium underline-offset-2 hover:underline"
                    trigger={<span className={i.status !== "open" ? "text-muted line-through decoration-1" : ""}>{i.title}</span>}>
                    {panels[i.id]}
                  </Modal>
                </td>
                <td className={TD}>{i.target_label && <Badge tone="outline">{i.target_label}</Badge>}</td>
                <td className={`${TD} text-sm whitespace-nowrap`}>
                  {ym ? (
                    <span className={late ? "font-semibold text-st-danger-fg" : ym === thisMonth ? "font-semibold" : ""}>
                      {formatMonth(ym)}{late && " · atrasada"}{ym === thisMonth && " · este mes"}
                    </span>
                  ) : <span className="text-muted">—</span>}
                </td>
                <td className={TD}><EffortTag effort={i.effort} /></td>
                {showStatus && <td className={`${TD} text-sm`}>{i.status === "open" ? IDEA_STATUS_LABEL.open : <Badge tone={i.status === "used" ? "ok" : "neutral"}>{IDEA_STATUS_LABEL[i.status]}</Badge>}</td>}
                {!readOnly && <td className={`${TD} w-24`}><IdeaStatusButtons idea={i} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
