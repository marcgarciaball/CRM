"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Bold, Heading1, Heading2, Italic, Link2, List, ListChecks, ListOrdered, Redo2, Undo2 } from "lucide-react";
import { saveNoteAction } from "@/app/actions/notes";
import { Spinner } from "@/components/saving";

/** Tras dejar de escribir este tiempo, se guarda solo. */
const SAVE_DELAY = 1500;
/** Si falla (sin conexión, error del servidor), se reintenta pasado este tiempo. */
const RETRY_DELAY = 5000;

type Status = { kind: "saved"; at?: Date } | { kind: "dirty" } | { kind: "saving" } | { kind: "error"; message: string } | { kind: "conflict" };

export type EditableNote = { id: string; version: number; title: string; note_date: string; content: JSONContent };

const extensions = [
  StarterKit.configure({
    code: false, codeBlock: false,
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false, autolink: true, protocols: ["mailto"], HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" } },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
];

/**
 * Editor de una nota: título, fecha y texto con formato. Se guarda solo a los 1,5 s de dejar de escribir, al salir de
 * la página y al cambiar de pestaña. Si otra persona guardó antes, deja de guardar y lo avisa (lo escrito sigue en
 * pantalla para copiarlo). Con `readOnly`, solo lectura.
 */
export function NoteEditor({ note, readOnly }: { note: EditableNote; readOnly: boolean }) {
  const [title, setTitle] = useState(note.title);
  const [date, setDate] = useState(note.note_date);
  const [status, setStatus] = useState<Status>({ kind: "saved" });
  // Contenido de partida, fijo: al refrescarse la página tras guardar llega otro objeto y no debe tocar el editor.
  const [initialContent] = useState(note.content);
  // Lo último escrito y la versión guardada: se leen al guardar, fuera del render.
  const latest = useRef({ title: note.title, date: note.note_date, content: note.content as unknown });
  const version = useRef(note.version);
  const dirty = useRef(false);
  const saving = useRef(false);
  const stopped = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (saving.current || stopped.current || !dirty.current) return;
    const { title, date, content } = latest.current;
    if (!title.trim()) { setStatus({ kind: "error", message: "Escribe un título para poder guardar." }); return; }
    if (!date) { setStatus({ kind: "error", message: "Pon una fecha para poder guardar." }); return; }
    saving.current = true;
    dirty.current = false;
    setStatus({ kind: "saving" });
    let result: Awaited<ReturnType<typeof saveNoteAction>> = null;
    try {
      result = await saveNoteAction({ id: note.id, version: version.current, title, note_date: date, content });
    } catch {
      // Sin conexión o fallo del servidor: se reintenta solo.
      saving.current = false;
      dirty.current = true;
      setStatus({ kind: "error", message: "No se ha podido guardar. Reintentando…" });
      timer.current = setTimeout(save, RETRY_DELAY);
      return;
    }
    saving.current = false;
    if (result?.conflict) {
      stopped.current = true;
      dirty.current = true;
      setStatus({ kind: "conflict" });
    } else if (result?.error) {
      // Error con explicación (sin permiso, nota borrada, demasiado larga…): reintentar no lo arregla. Se vuelve a
      // intentar con el siguiente cambio.
      dirty.current = true;
      setStatus({ kind: "error", message: result.error });
    } else {
      if (result?.version) version.current = result.version;
      if (dirty.current) schedule(); else setStatus({ kind: "saved", at: new Date() });
    }
  };
  const schedule = () => {
    if (stopped.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_DELAY);
  };
  const changed = () => {
    if (readOnly || stopped.current) return;
    dirty.current = true;
    setStatus((s) => (s.kind === "saving" ? s : { kind: "dirty" }));
    schedule();
  };

  const editor = useEditor({
    extensions,
    content: initialContent,
    editable: !readOnly,
    immediatelyRender: false,
    editorProps: { attributes: { class: "note-content", "aria-label": "Texto de la nota" } },
    onUpdate: ({ editor }) => {
      latest.current.content = editor.getJSON();
      changed();
    },
  });

  // Al salir de la página (navegación dentro de la app) o pasar a otra pestaña, se guarda lo pendiente; al cerrar la
  // pestaña con cambios sin guardar, el navegador pregunta.
  useEffect(() => {
    if (readOnly) return;
    const onHide = () => { if (document.visibilityState === "hidden") void save(); };
    const onUnload = (e: BeforeUnloadEvent) => { if (dirty.current || saving.current) e.preventDefault(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onUnload);
      void save();
    };
    // `save` lee todo de refs: basta con montarlo una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Título</span>
          <input className="page-title w-full border-b border-transparent bg-transparent outline-none hover:border-line focus:border-ink disabled:text-ink"
            value={title} maxLength={200} disabled={readOnly} aria-label="Título de la nota"
            onChange={(e) => { setTitle(e.target.value); latest.current.title = e.target.value; changed(); }}
            onBlur={() => void save()} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">Fecha</span>
          <input type="date" className="field !min-h-8 w-auto !py-1 font-mono text-sm" value={date} disabled={readOnly} required
            onChange={(e) => { if (!e.target.value) return; setDate(e.target.value); latest.current.date = e.target.value; changed(); }}
            onBlur={() => void save()} />
        </label>
      </div>
      {status.kind === "conflict" && (
        <div role="alert" className="mb-3 border border-ink bg-st-warn-bg px-3 py-2 text-sm text-st-warn-fg">
          <p className="font-semibold">Otra persona ha cambiado esta nota mientras escribías. Lo último tuyo no se ha guardado.</p>
          <p className="mt-1">Copia lo que necesites y recarga para ver su versión; después pega lo tuyo.</p>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={() => window.location.reload()}>Recargar</button>
        </div>
      )}
      <div className="border border-ink bg-surface">
        {!readOnly && editor && (
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-ink bg-surface px-1.5 py-1">
            <Toolbar editor={editor} />
            <SaveStatus status={status} />
          </div>
        )}
        <EditorContent editor={editor} className="px-4 py-3 sm:px-6 sm:py-5" />
        {!editor && <p className="px-4 pb-4 text-sm text-muted">Cargando el editor…</p>}
      </div>
      {!readOnly && <p className="mt-2 text-xs text-muted">Se guarda solo mientras escribes. Atajos: Ctrl/⌘+B negrita, Ctrl/⌘+I cursiva; empieza una línea con «- » para una lista o «[ ] » para una casilla.</p>}
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive("heading", { level: 1 }), h2: e.isActive("heading", { level: 2 }),
      bold: e.isActive("bold"), italic: e.isActive("italic"),
      bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"), task: e.isActive("taskList"), link: e.isActive("link"),
      undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  const link = () => {
    if (s.link) { c().extendMarkRange("link").unsetLink().run(); return; }
    const raw = window.prompt("Dirección del enlace (https://…)")?.trim();
    if (!raw) return;
    const href = /^(https?:|mailto:)/i.test(raw) ? raw : raw.includes("@") && !raw.includes("/") ? `mailto:${raw}` : `https://${raw}`;
    c().extendMarkRange("link").setLink({ href }).run();
  };
  return (
    <>
      <Tool label="Título" active={s.h1} onClick={() => c().toggleHeading({ level: 1 }).run()}><Heading1 size={17} /></Tool>
      <Tool label="Subtítulo" active={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 size={17} /></Tool>
      <Sep />
      <Tool label="Negrita" active={s.bold} onClick={() => c().toggleBold().run()}><Bold size={16} /></Tool>
      <Tool label="Cursiva" active={s.italic} onClick={() => c().toggleItalic().run()}><Italic size={16} /></Tool>
      <Tool label={s.link ? "Quitar enlace" : "Enlace"} active={s.link} onClick={link}><Link2 size={16} /></Tool>
      <Sep />
      <Tool label="Lista" active={s.bullet} onClick={() => c().toggleBulletList().run()}><List size={17} /></Tool>
      <Tool label="Lista numerada" active={s.ordered} onClick={() => c().toggleOrderedList().run()}><ListOrdered size={17} /></Tool>
      <Tool label="Casillas" active={s.task} onClick={() => c().toggleTaskList().run()}><ListChecks size={17} /></Tool>
      <Sep />
      <Tool label="Deshacer" disabled={!s.undo} onClick={() => c().undo().run()}><Undo2 size={16} /></Tool>
      <Tool label="Rehacer" disabled={!s.redo} onClick={() => c().redo().run()}><Redo2 size={16} /></Tool>
    </>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-5 w-px bg-line" />;

function Tool({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={`inline-flex size-8 items-center justify-center disabled:opacity-35 ${active ? "bg-ink text-white" : "text-ink hover:bg-subtle"}`}>
      {children}
    </button>
  );
}

function SaveStatus({ status }: { status: Status }) {
  const time = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return (
    <span role="status" aria-live="polite" className="ml-auto inline-flex items-center gap-1.5 px-2 font-mono text-xs text-muted">
      {status.kind === "saving" ? <><Spinner size={13} /> Guardando…</>
        : status.kind === "dirty" ? "Sin guardar"
        : status.kind === "error" ? <span className="text-st-danger-fg">✕ {status.message}</span>
        : status.kind === "conflict" ? <span className="text-st-danger-fg">✕ No guardado</span>
        : status.at ? `✓ Guardado ${time(status.at)}` : "✓ Guardado"}
    </span>
  );
}
