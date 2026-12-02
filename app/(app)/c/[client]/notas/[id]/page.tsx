import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAction } from "@/app/actions/work";
import { ActionButton } from "@/components/action-form";
import { NoteEditor } from "@/components/note-editor";
import { formatInstant } from "@/lib/dates";
import { isUuid } from "@/lib/form";
import { personName } from "@/lib/labels";
import { loadClient } from "@/lib/load";
import { clientPath } from "@/lib/paths";
import { getNote } from "@/lib/services/notes";

export const metadata: Metadata = { title: "Nota" };

/** Una nota a página completa: es para escribir largo. */
export default async function NotePage({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client: clientParam, id } = await params;
  if (!isUuid(id)) notFound();
  const { note, client } = await loadClient(clientParam, async (q) => ({ note: await getNote(q, id) }));
  // Una nota de otro cliente no existe en este.
  if (!note || note.client_id !== client.id) notFound();
  const readOnly = !!client.archived_at;
  return (
    <div className="max-w-3xl">
      <p className="eyebrow mb-2"><Link href={clientPath(client.id, "notas")} className="hover:underline">← Notas</Link></p>
      {/* `key` sin la versión: al refrescarse la página tras guardar, el editor sigue igual (no se pierde lo que se está
          escribiendo). Tras un conflicto se recarga la página entera. */}
      <NoteEditor key={note.id} readOnly={readOnly}
        note={{ id: note.id, version: note.version, title: note.title, note_date: note.note_date, content: note.content }} />
      <p className="mt-4 text-xs text-muted">
        Creada por {personName(note.created_by, note.created_by_name, "alguien")} el <span className="font-mono">{formatInstant(note.created_at)}</span>
      </p>
      {client.my_role === "owner" && !readOnly && (
        <div className="mt-6">
          <ActionButton action={deleteAction} fields={{ type: "note", id: note.id }} className="btn btn-danger btn-sm"
            confirm="¿Eliminar definitivamente esta nota? No se puede deshacer.">
            Eliminar definitivamente
          </ActionButton>
        </div>
      )}
    </div>
  );
}
