import { AppError } from "./errors";

/**
 * Documento de una nota: el JSON del editor (Tiptap). Lo que llega del navegador se limpia aquí antes de guardarlo:
 * solo los bloques, marcas y atributos que el editor usa; lo demás se descarta. Nunca se pinta como HTML.
 */
export type NoteMark = { type: string; attrs?: Record<string, unknown> };
export type NoteNode = { type: string; attrs?: Record<string, unknown>; content?: NoteNode[]; text?: string; marks?: NoteMark[] };
export type NoteDoc = { type: "doc"; content: NoteNode[] };

export const EMPTY_NOTE_DOC: NoteDoc = { type: "doc", content: [] };
/** Tope del JSON guardado (caracteres). */
export const MAX_NOTE_JSON = 500_000;
/** Tope del texto plano (el mismo que comprueba la base de datos). */
export const MAX_NOTE_TEXT = 100_000;

const BLOCKS = new Set(["paragraph", "heading", "bulletList", "orderedList", "listItem", "taskList", "taskItem", "blockquote", "horizontalRule", "hardBreak", "text"]);
const MARKS = new Set(["bold", "italic", "underline", "strike", "link"]);
const SAFE_LINK = /^(https?:|mailto:)/i;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function cleanMarks(marks: unknown): NoteMark[] {
  if (!Array.isArray(marks)) return [];
  const out: NoteMark[] = [];
  for (const m of marks) {
    if (!isObj(m) || typeof m.type !== "string" || !MARKS.has(m.type)) continue;
    if (m.type === "link") {
      const href = isObj(m.attrs) && typeof m.attrs.href === "string" ? m.attrs.href.trim() : "";
      if (SAFE_LINK.test(href)) out.push({ type: "link", attrs: { href } });
    } else out.push({ type: m.type });
  }
  return out;
}

function cleanNode(n: unknown): NoteNode | null {
  if (!isObj(n) || typeof n.type !== "string" || !BLOCKS.has(n.type)) return null;
  if (n.type === "text") {
    if (typeof n.text !== "string" || n.text === "") return null;
    const marks = cleanMarks(n.marks);
    return marks.length ? { type: "text", text: n.text, marks } : { type: "text", text: n.text };
  }
  let type = n.type;
  let attrs: Record<string, unknown> | undefined;
  if (type === "heading") {
    const level = isObj(n.attrs) ? n.attrs.level : undefined;
    if (level === 1 || level === 2 || level === 3) attrs = { level };
    else type = "paragraph";
  } else if (type === "taskItem") {
    attrs = { checked: isObj(n.attrs) && n.attrs.checked === true };
  } else if (type === "orderedList" && isObj(n.attrs) && Number.isInteger(n.attrs.start) && (n.attrs.start as number) > 1) {
    attrs = { start: n.attrs.start };
  }
  const node: NoteNode = { type, ...(attrs ? { attrs } : {}) };
  if (type !== "horizontalRule" && type !== "hardBreak" && Array.isArray(n.content)) {
    const content = n.content.map(cleanNode).filter((c): c is NoteNode => c !== null);
    if (content.length) node.content = content;
  }
  return node;
}

/** Limpia el documento que llega del editor. Error si no es un documento o es demasiado grande. */
export function cleanNoteDoc(input: unknown): NoteDoc {
  if (!isObj(input) || input.type !== "doc") throw new AppError("El contenido de la nota no es válido.");
  if (JSON.stringify(input).length > MAX_NOTE_JSON) throw new AppError("La nota es demasiado larga. Divídela en varias.");
  const content = Array.isArray(input.content) ? input.content.map(cleanNode).filter((c): c is NoteNode => c !== null) : [];
  return { type: "doc", content };
}

const LEAF_BLOCKS = new Set(["paragraph", "heading"]);

/** Texto plano del documento, un bloque por línea (para buscar y para el extracto de la lista). */
export function noteText(doc: NoteDoc): string {
  const lines: string[] = [];
  const inline = (n: NoteNode): string => n.type === "text" ? n.text ?? "" : n.type === "hardBreak" ? " " : (n.content ?? []).map(inline).join("");
  const walk = (n: NoteNode) => {
    if (LEAF_BLOCKS.has(n.type)) {
      const line = inline(n).trim();
      if (line) lines.push(line);
    } else (n.content ?? []).forEach(walk);
  };
  doc.content.forEach(walk);
  return lines.join("\n");
}
