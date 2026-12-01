import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { createIdeaAction } from "@/app/actions/ideas";
import { ActionForm } from "@/components/action-form";
import { FilterBar } from "@/components/filter-bar";
import { IdeaFields, IdeaPanel } from "@/components/idea-fields";
import { IdeasTable } from "@/components/ideas-table";
import { Modal } from "@/components/modal";
import { Empty, PageHeader } from "@/components/ui";
import { todayMadrid } from "@/lib/dates";
import { IDEA_PRIORITIES, IDEA_PRIORITY_LABEL } from "@/lib/labels";
import { loadClient } from "@/lib/load";
import { enumParam, one, type SearchParams } from "@/lib/params";
import { isPastMonth, listIdeas, listThemes } from "@/lib/services/ideas";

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
  const filtered = status !== "open" || priority || theme || search;
  return (
    <>
      <PageHeader title="Ideas" eyebrow={`Ideas y brainstorming de ${client.name}`} />
      {!readOnly && (
        <div className="mb-5">
          <Modal title="Nueva idea" wide triggerClassName="btn btn-primary inline-flex items-center gap-1.5" trigger={<><Plus size={16} aria-hidden /> Nueva idea</>}>
            <ActionForm action={createIdeaAction} resetOnSuccess submitLabel="Guardar idea">
              <input type="hidden" name="client_id" value={client.id} />
              <IdeaFields idPrefix="new-idea" themes={themes} withPriority />
            </ActionForm>
          </Modal>
        </div>
      )}
      <FilterBar search={{ name: "q", label: "Buscar" }} filters={[
        { name: "estado", label: "Estado", emptyLabel: "Pendientes", options: [
          { id: "used", label: "Usadas" }, { id: "discarded", label: "Descartadas" }, { id: "all", label: "Todas" },
        ] },
        { name: "prioridad", label: "Prioridad", emptyLabel: "Todas", options: IDEA_PRIORITIES.map((p) => ({ id: p, label: IDEA_PRIORITY_LABEL[p] })) },
        // El tema de la URL sale siempre como opción, aunque ya no lo use ninguna idea (si no, no se podría quitar).
        ...(themes.length > 0 || theme ? [{ name: "tema", label: "Tema", options: [...new Set([...themes, ...(theme ? [theme] : [])])].map((t) => ({ id: t, label: t })) }] : []),
      ]} />
      <p className="mb-2 text-xs text-muted">Pincha una idea para leerla, cambiar su prioridad o editarla. Pincha un encabezado para ordenar por esa columna.</p>
      {ideas.length === 0 ? (
        <div className="border-y border-ink py-2"><Empty>{filtered ? "No hay ideas con estos filtros." : "No hay ideas pendientes. Apunta la primera con «Nueva idea»."}</Empty></div>
      ) : (
        <IdeasTable ideas={ideas} readOnly={readOnly} thisMonth={thisMonth} panels={Object.fromEntries(ideas.map((i) => [i.id,
          <IdeaPanel key={i.id} idea={i} themes={themes} readOnly={readOnly} isOwner={client.my_role === "owner"} pastMonth={isPastMonth(i.target_month, today)} />]))} />
      )}
    </>
  );
}
