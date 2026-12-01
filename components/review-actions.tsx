"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { reviewDecideAction } from "@/app/actions/review";
import { useSavingSignal } from "@/components/saving";

const NAME_KEY = "review-name";

/**
 * Lo que puede hacer quien abre el enlace con una pieza: validarla, pedir cambios o comentar.
 * El nombre se rellena con el del enlace y se recuerda en este navegador.
 */
export function ReviewActions({ token, deliverable, revision, canDecide, defaultName }: {
  token: string; deliverable: string; revision: number; canDecide: boolean; defaultName: string;
}) {
  const [state, action, pending] = useActionState(reviewDecideAction, null);
  useSavingSignal(pending, state?.error);
  const nameRef = useRef<HTMLInputElement>(null);
  const commentRef = useRef<HTMLTextAreaElement>(null);
  // El nombre guardado en este navegador manda sobre el del enlace.
  useEffect(() => {
    const saved = window.localStorage.getItem(NAME_KEY);
    if (saved && nameRef.current) nameRef.current.value = saved;
  }, []);
  // Enviado: se vacía el comentario. Con error se conserva para no perder lo escrito.
  useEffect(() => {
    if (state?.ok && commentRef.current) commentRef.current.value = "";
  }, [state]);

  return (
    <form className="mt-4 border-t border-ink pt-3" onSubmit={(e) => {
      // Envío manual: React vaciaría el formulario también cuando la acción devuelve un error.
      e.preventDefault();
      const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => action(fd));
    }}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="deliverable" value={deliverable} />
      <input type="hidden" name="revision" value={revision} />
      <label className="label" htmlFor={`c-${deliverable}`}>{canDecide ? "Comentario (obligatorio si pides cambios)" : "Comentario"}</label>
      <textarea id={`c-${deliverable}`} name="comment" rows={3} maxLength={5000} ref={commentRef} className="field font-read" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {canDecide ? (
          <>
            <button type="submit" name="decision" value="approve" className="btn btn-primary" disabled={pending}>Validar</button>
            <button type="submit" name="decision" value="changes" className="btn btn-secondary" disabled={pending}>Pedir cambios</button>
            <button type="submit" name="decision" value="comment" className="btn btn-ghost" disabled={pending}>Solo comentar</button>
          </>
        ) : (
          <button type="submit" name="decision" value="comment" className="btn btn-secondary" disabled={pending}>Comentar</button>
        )}
        <label className="ml-auto flex items-center gap-2 text-xs text-muted">
          Firmas como
          <input ref={nameRef} name="name" required maxLength={80} defaultValue={defaultName} className="field !min-h-8 !w-36 !py-1 text-sm"
            onChange={(e) => window.localStorage.setItem(NAME_KEY, e.target.value)} />
        </label>
      </div>
      {pending && <p className="mt-2 text-sm text-muted">Enviando…</p>}
      {!pending && state?.error && <p role="alert" className="mt-2 border border-st-danger-fg bg-st-danger-bg px-3 py-2 text-sm text-st-danger-fg">{state.error}</p>}
      {!pending && state?.ok && <p role="status" className="mt-2 text-sm font-semibold">{state.notice}</p>}
    </form>
  );
}
