import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IdeaPanel } from "@/components/idea-fields";
import { PageHeader } from "@/components/ui";
import { todayMadrid } from "@/lib/dates";
import { isUuid } from "@/lib/form";
import { loadClient } from "@/lib/load";
import { clientPath } from "@/lib/paths";
import { getIdea, isPastMonth, listThemes } from "@/lib/services/ideas";

export const metadata: Metadata = { title: "Idea" };

/** Página propia de una idea (enlace directo). Desde la lista se abre en una ventana con el mismo contenido. */
export default async function IdeaPage({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client: clientParam, id } = await params;
  if (!isUuid(id)) notFound();
  const { idea, themes, client } = await loadClient(clientParam, async (q, _user, client) => ({
    idea: await getIdea(q, id), themes: await listThemes(q, client.id),
  }));
  // Una idea de otro cliente no existe en este.
  if (!idea || idea.client_id !== client.id) notFound();
  return (
    <div className="max-w-2xl">
      <PageHeader title={idea.title} eyebrow={<Link href={clientPath(client.id, "ideas")} className="hover:underline">Ideas</Link>} />
      <IdeaPanel idea={idea} themes={themes} readOnly={!!client.archived_at} isOwner={client.my_role === "owner"}
        pastMonth={isPastMonth(idea.target_month, todayMadrid())} />
    </div>
  );
}
