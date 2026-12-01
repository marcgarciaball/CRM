import { setIdeaStatusAction } from "@/app/actions/ideas";
import { ActionButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { formatMonth } from "@/lib/dates";
import type { IdeaStatus } from "@/lib/labels";
import type { Idea } from "@/lib/services/ideas";

/** Campos de una idea, para crearla y para editarla. Solo el título es obligatorio. */
export function IdeaFields({ idea, idPrefix, collapsed }: { idea?: Idea; idPrefix: string; collapsed?: boolean }) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const details = (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Texto" htmlFor={id("body")}>
          <textarea id={id("body")} name="body" rows={4} maxLength={5000} defaultValue={idea?.body} className="field font-read" />
        </Field>
      </div>
      <Field label="Para cuándo (mes)" htmlFor={id("month")} hint="Aproximado; puedes dejarlo vacío.">
        <input id={id("month")} name="month" type="month" defaultValue={idea?.target_month?.slice(0, 7)} className="field" />
      </Field>
      <Field label="Momento" htmlFor={id("label")} hint="Por ejemplo: San Valentín, verano…">
        <input id={id("label")} name="target_label" maxLength={60} defaultValue={idea?.target_label} className="field" />
      </Field>
    </div>
  );
  return (
    <div className="grid gap-3">
      <Field label="Idea" htmlFor={id("title")}>
        <input id={id("title")} name="title" required maxLength={200} defaultValue={idea?.title} className="field" placeholder="En una frase" />
      </Field>
      {collapsed ? (
        <details>
          <summary className="cursor-pointer text-sm underline underline-offset-2">Más detalles (texto, para cuándo)</summary>
          <div className="mt-3">{details}</div>
        </details>
      ) : details}
    </div>
  );
}

/** «febrero de 2027 · San Valentín», solo uno de los dos, o vacío. */
export const ideaWhen = (idea: Pick<Idea, "target_month" | "target_label">): string =>
  [idea.target_month && formatMonth(idea.target_month.slice(0, 7)), idea.target_label].filter(Boolean).join(" · ");

/** Usada / Descartar en las pendientes; Volver a pendiente en las cerradas. */
export function IdeaStatusButtons({ idea }: { idea: Pick<Idea, "id" | "status"> }) {
  const set = (status: IdeaStatus, label: string) => (
    <ActionButton key={status} action={setIdeaStatusAction} fields={{ id: idea.id, status }}>{label}</ActionButton>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {idea.status === "open" ? [set("used", "Usada"), set("discarded", "Descartar")] : set("open", "Volver a pendiente")}
    </div>
  );
}
