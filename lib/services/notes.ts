import { isLocalDate, type LocalDate } from "../dates";
import type { Q } from "../db/types";
import { AppError } from "../errors";
import { cleanNoteDoc, MAX_NOTE_TEXT, noteText, type NoteDoc } from "../note-doc";
import { LIST_LIMIT, updateVersioned } from "./core";

export type NoteListItem = {
  id: string; client_id: string; title: string; note_date: LocalDate;
  /** Comienzo del texto, para la lista. */
  excerpt: string;
  version: number; updated_at: Date; updated_by_name: string | null;
};
export type Note = NoteListItem & {
  content: NoteDoc; content_text: string; created_by: string | null; created_by_name: string | null; created_at: Date;
};
export type NoteMeta = { title: string; note_date: LocalDate };

const EXCERPT = 160;
const NOTE_FIELDS = `n.id, n.client_id, n.title, n.note_date, left(n.content_text, ${EXCERPT}) as excerpt, n.version, n.updated_at,
  u.display_name as updated_by_name`;
const FROM = "from notes n left join profiles u on u.id = n.updated_by";

function checkMeta(m: NoteMeta): NoteMeta {
  const title = m.title.trim();
  if (!title) throw new AppError("Escribe el título de la nota.");
  if (title.length > 200) throw new AppError("El título no puede tener más de 200 caracteres.");
  if (!isLocalDate(m.note_date)) throw new AppError("La fecha de la nota no es válida.");
  return { title, note_date: m.note_date };
}

export async function createNote(q: Q, clientId: string, meta: NoteMeta): Promise<string> {
  const m = checkMeta(meta);
  const [row] = await q<{ id: string }>("insert into notes (client_id, title, note_date) values ($1, $2, $3) returning id", [clientId, m.title, m.note_date]);
  return row.id;
}

export async function getNote(q: Q, id: string): Promise<Note | null> {
  const rows = await q<Note>(
    `select ${NOTE_FIELDS}, n.content, n.content_text, n.created_by, c.display_name as created_by_name, n.created_at
       ${FROM} left join profiles c on c.id = n.created_by where n.id = $1`, [id]);
  return rows[0] ?? null;
}

/** La más reciente primero. Busca en el título y en el texto. */
export function listNotes(q: Q, f: { client: string; search?: string }): Promise<NoteListItem[]> {
  return q<NoteListItem>(
    `select ${NOTE_FIELDS} ${FROM}
      where n.client_id = $1
        and ($2::text is null or position(lower($2) in lower(n.title)) > 0 or position(lower($2) in lower(n.content_text)) > 0)
      order by n.note_date desc, n.created_at desc
      limit ${LIST_LIMIT}`,
    [f.client, f.search?.trim() || null],
  );
}

/** Guarda título, fecha y documento (limpio). Con una versión vieja lanza `ConflictError`. Devuelve la versión nueva. */
export async function saveNote(q: Q, id: string, version: number, input: NoteMeta & { content: unknown }): Promise<number> {
  const m = checkMeta(input);
  const content = cleanNoteDoc(input.content);
  const text = noteText(content);
  if (text.length > MAX_NOTE_TEXT) throw new AppError("La nota es demasiado larga. Divídela en varias.");
  await updateVersioned(q, "notes", id, version, { title: m.title, note_date: m.note_date, content: JSON.stringify(content), content_text: text });
  return version + 1;
}
