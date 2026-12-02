import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { createNoteAction } from "@/app/actions/notes";
import { ActionButton } from "@/components/action-form";
import { FilterBar } from "@/components/filter-bar";
import { Empty, PageHeader } from "@/components/ui";
import { formatDate, formatInstant, todayMadrid } from "@/lib/dates";
import { loadClient } from "@/lib/load";
import { one, type SearchParams } from "@/lib/params";
import { notePath } from "@/lib/paths";
import { listNotes } from "@/lib/services/notes";

export const metadata: Metadata = { title: "Notas" };

export default async function NotesPage({ params, searchParams }: { params: Promise<{ client: string }>; searchParams: SearchParams }) {
  const search = one((await searchParams).q)?.slice(0, 200);
  const { notes, client } = await loadClient((await params).client, async (q, _user, client) => ({
    notes: await listNotes(q, { client: client.id, search }),
  }));
  const today = todayMadrid();
  return (
    <>
      <PageHeader title="Notas" eyebrow={`Weeklies y notas del equipo sobre ${client.name}`} />
      {!client.archived_at && (
        <div className="mb-5">
          <ActionButton action={createNoteAction} fields={{ client_id: client.id }} className="btn btn-primary">
            <Plus size={16} aria-hidden /> Nueva nota
          </ActionButton>
        </div>
      )}
      <FilterBar search={{ name: "q", label: "Buscar en las notas" }} filters={[]} />
      <div className="border-y border-ink">
        {notes.length === 0 ? (
          <div className="py-2"><Empty>{search ? "No hay notas con esa búsqueda." : "Aún no hay notas. Empieza la de la próxima weekly con «Nueva nota»."}</Empty></div>
        ) : (
          <ul>
            {notes.map((n) => (
              <li key={n.id} className="border-b border-line last:border-b-0">
                <Link href={notePath(n)} className="flex flex-col gap-0.5 px-1 py-3 hover:bg-subtle sm:flex-row sm:items-baseline sm:gap-4">
                  <span className="w-28 flex-none font-mono text-xs text-muted uppercase">{formatDate(n.note_date, today)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{n.title}</span>
                    {n.excerpt && <span className="font-read block truncate text-sm text-muted">{n.excerpt.replace(/\n+/g, " · ")}</span>}
                  </span>
                  <span className="flex-none text-xs text-muted">{n.updated_by_name ?? "Alguien"} · <span className="font-mono">{formatInstant(n.updated_at)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
