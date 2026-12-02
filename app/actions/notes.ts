"use server";

import { revalidatePath } from "next/cache";
import { run, type ActionState } from "@/lib/action";
import { formatDayMonth, todayMadrid } from "@/lib/dates";
import { AppError } from "@/lib/errors";
import { isUuid, uuid } from "@/lib/form";
import { clientPath, notePath } from "@/lib/paths";
import { createNote, getNote, saveNote } from "@/lib/services/notes";

/** «Nueva nota»: la crea con la fecha de hoy y abre el editor. */
export async function createNoteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async (q) => {
    const clientId = uuid(fd, "client_id");
    const today = todayMadrid();
    const id = await createNote(q, clientId, { title: `Weekly ${formatDayMonth(today)}`, note_date: today });
    return { redirect: notePath({ client_id: clientId, id }) };
  });
}

export type SaveNoteInput = { id: string; version: number; title: string; note_date: string; content: unknown };

/**
 * Guardado automático del editor. Devuelve la versión nueva; con una vieja, `conflict`. Refresca solo la lista y la
 * propia nota (no toda la app): si no, «Atrás» enseñaría la nota de antes y el siguiente guardado chocaría con el propio.
 */
export async function saveNoteAction(input: SaveNoteInput): Promise<ActionState> {
  return run(async (q) => {
    if (!isUuid(input?.id) || !Number.isInteger(input.version)) throw new AppError("La nota no es válida.");
    const version = await saveNote(q, input.id, input.version, {
      title: String(input.title ?? ""), note_date: String(input.note_date ?? ""), content: input.content,
    });
    const note = await getNote(q, input.id);
    if (note) {
      revalidatePath(clientPath(note.client_id, "notas"));
      revalidatePath(notePath(note));
    }
    return { state: { ok: true, version } };
  }, { revalidate: false });
}
