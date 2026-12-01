"use client";

import { useActionState, useState } from "react";
import { createReviewLinkAction } from "@/app/actions/review";
import { useSavingSignal } from "@/components/saving";

/** Crea un enlace de revisión y lo enseña una sola vez, listo para copiar y mandar. */
export function ReviewLinkCreator({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState(createReviewLinkAction, null);
  useSavingSignal(pending, state?.error);
  const [copied, setCopied] = useState<string | null>(null);
  const url = state?.href ? `${window.location.origin}${state.href}` : null;
  return (
    <div>
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="client_id" value={clientId} />
        <div className="min-w-48 flex-1">
          <label className="label" htmlFor="rl-label">Para quién es</label>
          <input id="rl-label" name="label" required maxLength={80} placeholder="Ej.: Maite" className="field" />
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Creando…" : "Crear enlace"}</button>
      </form>
      {state?.error && <p role="alert" className="mt-3 border border-st-danger-fg bg-st-danger-bg px-3 py-2 text-sm text-st-danger-fg">{state.error}</p>}
      {url && (
        <div className="mt-3 border border-ink bg-st-warn-bg p-3 text-sm text-st-warn-fg">
          <p className="font-semibold">Copia el enlace ahora: por seguridad no se vuelve a mostrar.</p>
          <div className="mt-2 flex gap-2">
            <input readOnly value={url} aria-label="Enlace de revisión" className="field font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(url))}>
              {copied === url ? "Copiado" : "Copiar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
