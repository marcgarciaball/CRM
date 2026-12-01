import { addCommentAction, deleteCommentAction } from "@/app/actions/work";
import { formatInstant } from "@/lib/dates";
import { describeActivity as describe } from "@/lib/activity-text";
import { personName } from "@/lib/labels";
import type { Activity, Comment, EntityType, Profile } from "@/lib/services/core";
import { ActionButton, ActionForm } from "./action-form";
import { Empty, Section } from "./ui";

/** `isOwner`: la propiedad del cliente puede borrar cualquier comentario; `readOnly` (cliente archivado): sin borrar ni comentar. */
export function Comments({ type, id, comments, user, isOwner, readOnly = false }: {
  type: EntityType; id: string; comments: Comment[]; user: Profile; isOwner: boolean; readOnly?: boolean;
}) {
  return (
    <Section id="comentarios" title="Comentarios" count={comments.length}>
      {comments.length === 0 ? <Empty>Sin comentarios todavía.</Empty> : (
        <ul className="mb-3">
          {comments.map((c) => (
            <li key={c.id} className="border-b border-line py-2.5 first:pt-0">
              <p className="text-xs text-muted">
                <span className="font-semibold text-ink">{personName(c.created_by, c.author_name, "Alguien")}</span> · <span className="font-mono">{formatInstant(c.created_at)}</span>
              </p>
              <p className="font-read mt-0.5 text-sm break-words whitespace-pre-wrap">{c.body}</p>
              {!readOnly && (c.created_by === user.id || isOwner) && (
                <ActionButton action={deleteCommentAction} fields={{ id: c.id }} confirm="¿Borrar este comentario?" className="mt-1 text-xs text-muted underline">
                  Borrar
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <ActionForm action={addCommentAction} submitLabel="Comentar" pendingLabel="Enviando…" resetOnSuccess>
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="id" value={id} />
          <label className="label" htmlFor={`comment-${id}`}>Nuevo comentario</label>
          <textarea id={`comment-${id}`} name="body" required maxLength={5000} rows={3} className="field" />
        </ActionForm>
      )}
    </Section>
  );
}

export { describeActivity } from "@/lib/activity-text";

/** `people`: todas las personas del cliente, también las desactivadas; quien no esté es un antiguo miembro. */
export function History({ type, activity, people }: { type: EntityType; activity: Activity[]; people: Profile[] }) {
  const names = new Map(people.map((p) => [p.id, p.display_name]));
  if (activity.length === 0) return <Empty>Sin cambios registrados.</Empty>;
  return (
    <ol className="space-y-1.5 text-sm">
      {activity.map((a) => (
        <li key={a.id}>
          <span className="font-mono text-xs text-muted">{formatInstant(a.created_at)} · </span>
          <span className="font-medium">{personName(a.actor_id, a.actor_name, "Sistema")}</span> {describe(a, type, names)}
        </li>
      ))}
    </ol>
  );
}
