import { Check, RotateCcw, X } from "lucide-react";
import { setIdeaPriorityAction, setIdeaStatusAction, updateIdeaAction } from "@/app/actions/ideas";
import { deleteAction } from "@/app/actions/work";
import { ActionButton, ActionForm } from "@/components/action-form";
import { Badge, Field } from "@/components/ui";
import { formatInstant, formatMonth } from "@/lib/dates";
import {
  IDEA_EFFORTS, IDEA_EFFORT_LABEL, IDEA_PRIORITIES, IDEA_PRIORITY_LABEL, IDEA_STATUS_LABEL, personName,
  type IdeaEffort, type IdeaPriority,
} from "@/lib/labels";
import type { Idea } from "@/lib/services/ideas";

/**
 * Campos de una idea. Solo el título es obligatorio. `withPriority`: al crear (al editar, la prioridad se cambia con
 * un clic y el formulario no la lleva). `compact`: lo que no es título ni prioridad, en «Más detalles».
 */
export function IdeaFields({ idea, idPrefix, themes, compact, withPriority }: {
  idea?: Idea; idPrefix: string; themes: string[]; compact?: boolean; withPriority?: boolean;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const select = (name: string, label: string, value: string, opts: { id: string; label: string }[]) => (
    <Field label={label} htmlFor={id(name)}>
      <select id={id(name)} name={name} defaultValue={value} className="field">
        {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </Field>
  );
  const details = (
    <div className="grid gap-3 sm:grid-cols-3">
      {select("effort", "Esfuerzo", idea?.effort ?? "", [{ id: "", label: "Sin indicar" }, ...IDEA_EFFORTS.map((e) => ({ id: e, label: IDEA_EFFORT_LABEL[e] }))])}
      <Field label="Tema" htmlFor={id("label")}>
        <input id={id("label")} name="target_label" maxLength={60} defaultValue={idea?.target_label} className="field" list={id("themes")} placeholder="Navidad, Reyes…" />
        <datalist id={id("themes")}>{themes.map((t) => <option key={t} value={t} />)}</datalist>
      </Field>
      <Field label="Para cuándo (mes)" htmlFor={id("month")}>
        <input id={id("month")} name="month" type="month" defaultValue={idea?.target_month?.slice(0, 7)} className="field" />
      </Field>
      <div className="sm:col-span-3">
        <Field label="Texto" htmlFor={id("body")}>
          <textarea id={id("body")} name="body" rows={compact ? 3 : 8} maxLength={5000} defaultValue={idea?.body} className="field font-read" />
        </Field>
      </div>
    </div>
  );
  return (
    <div className="grid gap-3">
      <div className={`grid gap-3 ${withPriority ? "sm:grid-cols-[1fr_9rem]" : ""}`}>
        <Field label="Idea" htmlFor={id("title")}>
          <input id={id("title")} name="title" required maxLength={200} defaultValue={idea?.title} className="field" placeholder="En una frase" />
        </Field>
        {withPriority && select("priority", "Prioridad", idea?.priority ?? "medium", IDEA_PRIORITIES.map((p) => ({ id: p, label: IDEA_PRIORITY_LABEL[p] })))}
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

/** Punto de prioridad, siempre relleno: naranja = alta, amarillo = media, azul grisáceo = baja. */
export function PriorityDot({ priority }: { priority: IdeaPriority }) {
  const cls = priority === "high" ? "border-accent bg-accent"
    : priority === "medium" ? "border-[#f5b700] bg-[#f5b700]" : "border-[#9db4cf] bg-[#9db4cf]";
  return <span aria-hidden className={`inline-block size-3 shrink-0 rounded-full border-2 ${cls}`} />;
}

/** Alta / Media / Baja con un clic. */
function PriorityPicker({ idea, readOnly }: { idea: Pick<Idea, "id" | "priority">; readOnly: boolean }) {
  return (
    <div role="group" aria-label="Prioridad" className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-sm font-semibold">Prioridad</span>
      {IDEA_PRIORITIES.map((p) => {
        const current = idea.priority === p;
        const content = <><PriorityDot priority={p} /> {IDEA_PRIORITY_LABEL[p]}</>;
        if (current || readOnly) {
          return <span key={p} aria-current={current ? "true" : undefined}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-sm ${current ? "border-ink bg-ink font-semibold text-white" : "border-line text-muted"}`}>{content}</span>;
        }
        return (
          <ActionButton key={p} action={setIdeaPriorityAction} fields={{ id: idea.id, priority: p }}
            className="inline-flex items-center gap-1.5 border border-line px-2.5 py-1 text-sm hover:border-ink">{content}</ActionButton>
        );
      })}
    </div>
  );
}

/** ✓ Usada y ✕ Descartar en las pendientes; ↺ Volver a pendiente en las cerradas. Los errores salen debajo. */
export function IdeaStatusButtons({ idea, withText }: { idea: Pick<Idea, "id" | "status" | "title">; withText?: boolean }) {
  const btn = (status: Idea["status"], label: string, Icon: typeof Check) => (
    <ActionButton key={status} action={setIdeaStatusAction} fields={{ id: idea.id, status }}
      className={withText ? "btn btn-secondary btn-sm" : "flex size-9 items-center justify-center border border-transparent hover:border-ink"} title={label}>
      <Icon size={16} aria-hidden />
      {withText ? <span className="ml-1">{label}</span> : <span className="sr-only">{label}: «{idea.title}»</span>}
    </ActionButton>
  );
  return (
    <div className={`flex shrink-0 flex-wrap items-center gap-1 ${withText ? "" : "w-[4.75rem] justify-end"}`}>
      {idea.status === "open"
        ? [btn("used", "Usada", Check), btn("discarded", "Descartar", X)]
        : btn("open", "Volver a pendiente", RotateCcw)}
    </div>
  );
}

export const EffortTag = ({ effort }: { effort: IdeaEffort | null }) =>
  effort ? <span className="text-xs whitespace-nowrap text-muted">Esfuerzo {IDEA_EFFORT_LABEL[effort].toLowerCase()}</span> : null;

/** Tema, esfuerzo, mes y estado de una idea, en una línea. */
function IdeaTags({ idea, showMonth }: { idea: Idea; showMonth: boolean }) {
  return (
    <>
      {idea.target_label && <Badge tone="outline">{idea.target_label}</Badge>}
      <EffortTag effort={idea.effort} />
      {showMonth && idea.target_month && <span className="text-xs text-muted">{formatMonth(idea.target_month.slice(0, 7))}</span>}
      {idea.status !== "open" && <Badge tone={idea.status === "used" ? "ok" : "neutral"}>{IDEA_STATUS_LABEL[idea.status]}</Badge>}
    </>
  );
}

/** Todo de una idea: etiquetas, prioridad, estado, texto y, plegado, el formulario para editarla. En ventana y en su página. */
export function IdeaPanel({ idea, themes, readOnly, isOwner, pastMonth }: {
  idea: Idea; themes: string[]; readOnly: boolean; isOwner: boolean; pastMonth: boolean;
}) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <IdeaTags idea={idea} showMonth />
        {pastMonth && idea.status === "open" && <Badge tone="danger">Fecha pasada</Badge>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PriorityPicker idea={idea} readOnly={readOnly} />
        {!readOnly && <IdeaStatusButtons idea={idea} withText />}
      </div>
      {idea.body ? <p className="font-read border-l-2 border-ink pl-3 whitespace-pre-line">{idea.body}</p> : <p className="text-sm text-muted">Sin texto.</p>}
      <p className="text-xs text-muted">Añadida por {personName(idea.created_by, idea.created_by_name, "alguien")} el <span className="font-mono">{formatInstant(idea.created_at)}</span></p>
      {!readOnly && (
        <details className="border-t border-line pt-3">
          <summary className="cursor-pointer text-sm font-semibold underline underline-offset-2">Editar</summary>
          <div className="mt-3">
            <ActionForm action={updateIdeaAction} version={idea.version} warnUnsaved>
              <input type="hidden" name="id" value={idea.id} />
              <IdeaFields idea={idea} idPrefix={`idea-${idea.id}`} themes={themes} />
            </ActionForm>
            {isOwner && (
              <div className="mt-4">
                <ActionButton action={deleteAction} fields={{ type: "idea", id: idea.id }} className="btn btn-danger btn-sm"
                  confirm="¿Eliminar definitivamente esta idea? No se puede deshacer. Si ya no sirve, mejor márcala como descartada.">
                  Eliminar definitivamente
                </ActionButton>
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
