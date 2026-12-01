import Link from "next/link";
import { Check, RotateCcw, X } from "lucide-react";
import { setIdeaPriorityAction, setIdeaStatusAction } from "@/app/actions/ideas";
import { ActionButton } from "@/components/action-form";
import { Badge, Field } from "@/components/ui";
import { formatInstant, formatMonth } from "@/lib/dates";
import {
  IDEA_EFFORTS, IDEA_EFFORT_LABEL, IDEA_PRIORITIES, IDEA_PRIORITY_LABEL, IDEA_STATUS_LABEL, personName,
  type IdeaEffort, type IdeaPriority,
} from "@/lib/labels";
import { ideaPath } from "@/lib/paths";
import type { Idea } from "@/lib/services/ideas";

const EFFORT_DOT: Record<IdeaEffort, string> = { low: "🟢", medium: "🟡", high: "🔴" };
const NEXT_PRIORITY: Record<IdeaPriority, IdeaPriority> = { high: "medium", medium: "low", low: "high" };

/**
 * Campos de una idea, para crearla y para editarla. Solo el título es obligatorio. `compact`: el título y la prioridad
 * a la vista, y lo demás en «Más detalles» (formulario de nueva idea).
 */
export function IdeaFields({ idea, idPrefix, themes, compact }: { idea?: Idea; idPrefix: string; themes: string[]; compact?: boolean }) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const select = (name: string, label: string, value: string, opts: { id: string; label: string }[]) => (
    <Field label={label} htmlFor={id(name)}>
      <select id={id(name)} name={name} defaultValue={value} className="field">
        {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </Field>
  );
  const priority = select("priority", "Prioridad", idea?.priority ?? "medium", IDEA_PRIORITIES.map((p) => ({ id: p, label: IDEA_PRIORITY_LABEL[p] })));
  const details = (
    <div className="grid gap-3 sm:grid-cols-3">
      {select("effort", "Esfuerzo", idea?.effort ?? "", [{ id: "", label: "Sin indicar" }, ...IDEA_EFFORTS.map((e) => ({ id: e, label: `${EFFORT_DOT[e]} ${IDEA_EFFORT_LABEL[e]}` }))])}
      <Field label="Tema" htmlFor={id("label")}>
        <input id={id("label")} name="target_label" maxLength={60} defaultValue={idea?.target_label} className="field" list={id("themes")} placeholder="Navidad, Reyes…" />
        <datalist id={id("themes")}>{themes.map((t) => <option key={t} value={t} />)}</datalist>
      </Field>
      <Field label="Para cuándo (mes)" htmlFor={id("month")}>
        <input id={id("month")} name="month" type="month" defaultValue={idea?.target_month?.slice(0, 7)} className="field" />
      </Field>
      <div className="sm:col-span-3">
        <Field label="Texto" htmlFor={id("body")}>
          <textarea id={id("body")} name="body" rows={compact ? 3 : 6} maxLength={5000} defaultValue={idea?.body} className="field font-read" />
        </Field>
      </div>
    </div>
  );
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <Field label="Idea" htmlFor={id("title")}>
          <input id={id("title")} name="title" required maxLength={200} defaultValue={idea?.title} className="field" placeholder="En una frase" />
        </Field>
        {priority}
      </div>
      {compact ? (
        <details>
          <summary className="cursor-pointer text-sm underline underline-offset-2">Más detalles (esfuerzo, tema, mes, texto)</summary>
          <div className="mt-3">{details}</div>
        </details>
      ) : details}
    </div>
  );
}

/** Punto de prioridad: naranja lleno = alta, anillo negro = media, anillo gris = baja. */
export function PriorityDot({ priority }: { priority: IdeaPriority }) {
  const cls = priority === "high" ? "border-accent bg-accent" : priority === "medium" ? "border-ink" : "border-muted/50";
  return <span aria-hidden className={`inline-block size-3 shrink-0 rounded-full border-2 ${cls}`} />;
}

/** Clic en el punto: alta → media → baja → alta. */
function PriorityButton({ idea, readOnly }: { idea: Pick<Idea, "id" | "title" | "priority">; readOnly: boolean }) {
  const label = `Prioridad ${IDEA_PRIORITY_LABEL[idea.priority].toLowerCase()}`;
  if (readOnly) return <span className="flex size-8 items-center justify-center" title={label}><PriorityDot priority={idea.priority} /><span className="sr-only">{label}</span></span>;
  const next = NEXT_PRIORITY[idea.priority];
  return (
    <ActionButton action={setIdeaPriorityAction} fields={{ id: idea.id, priority: next }} className="flex size-8 shrink-0 items-center justify-center hover:bg-subtle"
      title={`${label}. Clic para cambiarla a ${IDEA_PRIORITY_LABEL[next].toLowerCase()}`}>
      <PriorityDot priority={idea.priority} />
      <span className="sr-only">{label} de «{idea.title}». Cambiar a {IDEA_PRIORITY_LABEL[next].toLowerCase()}</span>
    </ActionButton>
  );
}

/** ✓ Usada y ✕ Descartar en las pendientes; ↺ Volver a pendiente en las cerradas. */
export function IdeaStatusButtons({ idea, withText }: { idea: Pick<Idea, "id" | "status" | "title">; withText?: boolean }) {
  const btn = (status: Idea["status"], label: string, Icon: typeof Check) => (
    <ActionButton key={status} action={setIdeaStatusAction} fields={{ id: idea.id, status }}
      className={withText ? "btn btn-secondary btn-sm" : "flex size-8 items-center justify-center border border-transparent hover:border-ink"} title={label}>
      <Icon size={16} aria-hidden />
      {withText ? <span className="ml-1">{label}</span> : <span className="sr-only">{label}: «{idea.title}»</span>}
    </ActionButton>
  );
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1">
      {idea.status === "open"
        ? [btn("used", "Usada", Check), btn("discarded", "Descartar", X)]
        : btn("open", "Volver a pendiente", RotateCcw)}
    </div>
  );
}

/** Esfuerzo con su color: 🟢 bajo · 🟡 medio · 🔴 alto. */
export const EffortTag = ({ effort }: { effort: IdeaEffort | null }) =>
  effort ? <span className="text-xs whitespace-nowrap text-muted">{EFFORT_DOT[effort]} {IDEA_EFFORT_LABEL[effort].toLowerCase()}</span> : null;

/**
 * Una idea en una línea: prioridad, título, tema y esfuerzo. Al pinchar se despliega el texto. `showMonth`: en los
 * grupos que no son de un solo mes (atrasadas, más adelante).
 */
export function IdeaRow({ idea, showMonth, readOnly }: { idea: Idea; showMonth: boolean; readOnly: boolean }) {
  return (
    <li className="flex items-start gap-1 border-b border-line py-1 last:border-b-0">
      <PriorityButton idea={idea} readOnly={readOnly} />
      <details className="group min-w-0 flex-1">
        <summary className="flex min-h-8 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-0.5 py-1 [&::-webkit-details-marker]:hidden">
          <span className={`font-medium group-open:underline ${idea.status !== "open" ? "text-muted line-through decoration-1" : ""}`}>{idea.title}</span>
          {idea.target_label && <Badge tone="outline">{idea.target_label}</Badge>}
          <EffortTag effort={idea.effort} />
          {showMonth && idea.target_month && <span className="text-xs text-muted">{formatMonth(idea.target_month.slice(0, 7))}</span>}
          {idea.status !== "open" && <Badge tone={idea.status === "used" ? "ok" : "neutral"}>{IDEA_STATUS_LABEL[idea.status]}</Badge>}
        </summary>
        <div className="mb-2 border-l-2 border-ink pl-3">
          {idea.body ? <p className="font-read text-sm whitespace-pre-line">{idea.body}</p> : <p className="text-sm text-muted">Sin texto.</p>}
          <p className="mt-2 text-xs text-muted">
            {personName(idea.created_by, idea.created_by_name, "Alguien")} · <span className="font-mono">{formatInstant(idea.created_at)}</span>
            {" · "}<Link href={ideaPath(idea)} className="link">{readOnly ? "Abrir" : "Editar"}</Link>
          </p>
        </div>
      </details>
      {!readOnly && <IdeaStatusButtons idea={idea} />}
    </li>
  );
}
