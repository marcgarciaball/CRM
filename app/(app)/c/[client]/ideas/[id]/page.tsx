import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateIdeaAction } from "@/app/actions/ideas";
import { deleteAction } from "@/app/actions/work";
import { ActionButton, ActionForm } from "@/components/action-form";
import { EffortTag, IdeaFields, IdeaStatusButtons, PriorityDot } from "@/components/idea-fields";
import { Badge, PageHeader, Section } from "@/components/ui";
import { formatInstant, formatMonth, todayMadrid } from "@/lib/dates";
import { isUuid } from "@/lib/form";
import { IDEA_PRIORITY_LABEL, IDEA_STATUS_LABEL, personName } from "@/lib/labels";
import { loadClient } from "@/lib/load";
import { clientPath } from "@/lib/paths";
import { getIdea, isPastMonth, listThemes } from "@/lib/services/ideas";

export const metadata: Metadata = { title: "Idea" };

export default async function IdeaPage({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client: clientParam, id } = await params;
  if (!isUuid(id)) notFound();
  const { idea, themes, client } = await loadClient(clientParam, async (q, _user, client) => ({ idea: await getIdea(q, id), themes: await listThemes(q, client.id) }));
  // Una idea de otro cliente no existe en este.
  if (!idea || idea.client_id !== client.id) notFound();
  const readOnly = !!client.archived_at;
  return (
    <div className="max-w-2xl">
      <PageHeader title={idea.title} eyebrow={<Link href={clientPath(client.id, "ideas")} className="hover:underline">Ideas</Link>}>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge tone={idea.status === "used" ? "ok" : idea.status === "discarded" ? "neutral" : "info"}>{IDEA_STATUS_LABEL[idea.status]}</Badge>
          {idea.status === "open" && isPastMonth(idea.target_month, todayMadrid()) && <Badge tone="danger">Fecha pasada</Badge>}
          <span className="inline-flex items-center gap-1 text-sm"><PriorityDot priority={idea.priority} /> Prioridad {IDEA_PRIORITY_LABEL[idea.priority].toLowerCase()}</span>
          {idea.target_label && <Badge tone="outline">{idea.target_label}</Badge>}
          <EffortTag effort={idea.effort} />
          {idea.target_month && <span className="text-sm text-muted">{formatMonth(idea.target_month.slice(0, 7))}</span>}
        </div>
        <p className="mt-1 text-xs text-muted">
          Añadida por {personName(idea.created_by, idea.created_by_name, "alguien")} el <span className="font-mono">{formatInstant(idea.created_at)}</span>
        </p>
      </PageHeader>
      {readOnly ? (
        idea.body && <p className="font-read text-sm whitespace-pre-line">{idea.body}</p>
      ) : <>
        <div className="mb-6"><IdeaStatusButtons idea={idea} withText /></div>
        <Section title="Editar idea">
          <ActionForm action={updateIdeaAction} version={idea.version} warnUnsaved>
            <input type="hidden" name="id" value={idea.id} />
            <IdeaFields idea={idea} idPrefix="idea" themes={themes} />
          </ActionForm>
        </Section>
        {client.my_role === "owner" && (
          <ActionButton action={deleteAction} fields={{ type: "idea", id: idea.id }} className="btn btn-danger btn-sm"
            confirm="¿Eliminar definitivamente esta idea? No se puede deshacer. Si ya no sirve, mejor márcala como descartada.">
            Eliminar definitivamente
          </ActionButton>
        )}
      </>}
    </div>
  );
}
