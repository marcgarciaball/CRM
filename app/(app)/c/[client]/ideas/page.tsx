import type { Metadata } from "next";
import Link from "next/link";
import { createIdeaAction } from "@/app/actions/ideas";
import { ActionForm } from "@/components/action-form";
import { FilterBar } from "@/components/filter-bar";
import { IdeaFields, IdeaStatusButtons, ideaWhen } from "@/components/idea-fields";
import { Badge, Empty, PageHeader, Section } from "@/components/ui";
import { formatInstant, todayMadrid } from "@/lib/dates";
import { IDEA_STATUS_LABEL, personName } from "@/lib/labels";
import { loadClient } from "@/lib/load";
import { enumParam, one, type SearchParams } from "@/lib/params";
import { ideaPath } from "@/lib/paths";
import { isPastMonth, listIdeas } from "@/lib/services/ideas";

export const metadata: Metadata = { title: "Ideas" };

const STATUS_FILTER = ["used", "discarded", "all"] as const;

export default async function IdeasPage({ params, searchParams }: { params: Promise<{ client: string }>; searchParams: SearchParams }) {
  const sp = await searchParams;
  const status = enumParam(sp.estado, STATUS_FILTER) ?? "open";
  const { ideas, client } = await loadClient((await params).client, async (q, _user, client) => ({
    ideas: await listIdeas(q, { client: client.id, status, search: one(sp.q)?.slice(0, 200) }),
  }));
  const today = todayMadrid();
  const readOnly = !!client.archived_at;
  return (
    <>
      <PageHeader title="Ideas" eyebrow={`Ideas y brainstorming de ${client.name}`} />
      {!readOnly && (
        <Section id="nueva" title="Nueva idea">
          <ActionForm action={createIdeaAction} resetOnSuccess submitLabel="Guardar idea" className="border border-ink bg-subtle p-3">
            <input type="hidden" name="client_id" value={client.id} />
            <IdeaFields idPrefix="new-idea" collapsed />
          </ActionForm>
        </Section>
      )}
      <FilterBar search={{ name: "q", label: "Buscar en las ideas" }} filters={[
        { name: "estado", label: "Estado", emptyLabel: "Pendientes", options: [
          { id: "used", label: "Usadas" }, { id: "discarded", label: "Descartadas" }, { id: "all", label: "Todas" },
        ] },
      ]} />
      <div className="border-y border-ink">
        {ideas.length === 0 ? <div className="py-2"><Empty>{status === "open" && !sp.q ? "No hay ideas pendientes. Apunta la primera arriba." : "No hay ideas con estos filtros."}</Empty></div> : (
          <ul>
            {ideas.map((i) => {
              const when = ideaWhen(i);
              return (
                <li key={i.id} className="border-b border-line py-3 last:border-b-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={ideaPath(i)} className="link font-medium">{i.title}</Link>
                    {i.status !== "open" && <Badge tone={i.status === "used" ? "ok" : "neutral"}>{IDEA_STATUS_LABEL[i.status]}</Badge>}
                    {i.status === "open" && isPastMonth(i.target_month, today) && <Badge tone="danger">Fecha pasada</Badge>}
                    {when && <span className="text-sm text-muted">{when}</span>}
                  </div>
                  {i.body && <p className="font-read mt-1 line-clamp-3 text-sm whitespace-pre-line">{i.body}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <p className="text-xs text-muted">
                      Añadida por {personName(i.created_by, i.created_by_name, "alguien")} el <span className="font-mono">{formatInstant(i.created_at)}</span>
                    </p>
                    {!readOnly && <div className="ml-auto"><IdeaStatusButtons idea={i} /></div>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
