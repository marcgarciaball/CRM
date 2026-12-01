import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { createIdeaAction } from "@/app/actions/ideas";
import { ActionForm } from "@/components/action-form";
import { FilterBar } from "@/components/filter-bar";
import { IdeaFields, IdeaRow, PriorityDot } from "@/components/idea-fields";
import { Empty, PageHeader } from "@/components/ui";
import { addMonths, formatMonth, todayMadrid } from "@/lib/dates";
import { IDEA_PRIORITIES, IDEA_PRIORITY_LABEL } from "@/lib/labels";
import { loadClient } from "@/lib/load";
import { enumParam, one, type SearchParams } from "@/lib/params";
import { groupIdeas, listIdeas, listThemes, type IdeaGroupKey } from "@/lib/services/ideas";

export const metadata: Metadata = { title: "Ideas" };

const STATUS_FILTER = ["used", "discarded", "all"] as const;

export default async function IdeasPage({ params, searchParams }: { params: Promise<{ client: string }>; searchParams: SearchParams }) {
  const sp = await searchParams;
  const status = enumParam(sp.estado, STATUS_FILTER) ?? "open";
  const priority = enumParam(sp.prioridad, IDEA_PRIORITIES);
  const theme = one(sp.tema)?.slice(0, 60);
  const search = one(sp.q)?.slice(0, 200);
  const { ideas, themes, client } = await loadClient((await params).client, async (q, _user, client) => ({
    ideas: await listIdeas(q, { client: client.id, status, priority, theme, search }),
    themes: await listThemes(q, client.id),
  }));
  const today = todayMadrid();
  const thisMonth = today.slice(0, 7);
  const readOnly = !!client.archived_at;
  const groups = groupIdeas(ideas, today);
  const TITLE: Record<IdeaGroupKey, string> = {
    late: "Atrasadas",
    now: `Este mes · ${formatMonth(thisMonth)}`,
    next: `Próximo mes · ${formatMonth(addMonths(thisMonth, 1))}`,
    later: "Más adelante",
    none: "Sin fecha",
  };
  const filtered = status !== "open" || priority || theme || search;
  return (
    <>
      <PageHeader title="Ideas" eyebrow={`Ideas y brainstorming de ${client.name}`} />
      {!readOnly && (
        <details className="group mb-5">
          <summary className="btn btn-primary inline-flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
            <Plus size={16} aria-hidden /> Nueva idea
          </summary>
          <ActionForm action={createIdeaAction} resetOnSuccess submitLabel="Guardar idea" className="mt-3 border border-ink bg-subtle p-3">
            <input type="hidden" name="client_id" value={client.id} />
            <IdeaFields idPrefix="new-idea" themes={themes} compact />
          </ActionForm>
        </details>
      )}
      <FilterBar search={{ name: "q", label: "Buscar" }} filters={[
        { name: "estado", label: "Estado", emptyLabel: "Pendientes", options: [
          { id: "used", label: "Usadas" }, { id: "discarded", label: "Descartadas" }, { id: "all", label: "Todas" },
        ] },
        { name: "prioridad", label: "Prioridad", emptyLabel: "Todas", options: IDEA_PRIORITIES.map((p) => ({ id: p, label: IDEA_PRIORITY_LABEL[p] })) },
        ...(themes.length > 0 ? [{ name: "tema", label: "Tema", options: themes.map((t) => ({ id: t, label: t })) }] : []),
      ]} />
      <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        {IDEA_PRIORITIES.map((p) => <span key={p} className="inline-flex items-center gap-1"><PriorityDot priority={p} /> {IDEA_PRIORITY_LABEL[p]}</span>)}
        <span>· Clic en el punto para cambiar la prioridad; en la idea, para leerla.</span>
      </p>
      {groups.length === 0 ? (
        <div className="border-y border-ink py-2"><Empty>{filtered ? "No hay ideas con estos filtros." : "No hay ideas pendientes. Apunta la primera con «Nueva idea»."}</Empty></div>
      ) : groups.map((g) => (
        <section key={g.key} className="mb-6" aria-labelledby={`grupo-${g.key}`}>
          <h2 id={`grupo-${g.key}`} className={`flex items-baseline justify-between border-b-2 pb-1 text-sm font-extrabold tracking-tight uppercase ${g.key === "late" ? "border-st-danger-fg text-st-danger-fg" : "border-ink"}`}>
            {TITLE[g.key]}
            <span className="font-mono text-xs font-medium">{g.ideas.length}</span>
          </h2>
          <ul>
            {g.ideas.map((i) => <IdeaRow key={i.id} idea={i} showMonth={g.key === "late" || g.key === "later"} readOnly={readOnly} />)}
          </ul>
        </section>
      ))}
    </>
  );
}
