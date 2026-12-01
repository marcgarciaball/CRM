"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Check, LoaderCircle, X } from "lucide-react";

// Estado de guardado de toda la página. Cada componente con una acción de servidor avisa con
// `useSavingSignal(pending, error)` y `SavingIndicator` lo enseña: «Guardando…» mientras haya alguna en curso y, al
// terminar, «Guardado» o «No se ha podido guardar».
type Result = { kind: "ok" | "error" } | null;
let snapshot: { saving: number; result: Result } = { saving: 0, result: null };
const listeners = new Set<() => void>();
const set = (next: Partial<typeof snapshot>) => { snapshot = { ...snapshot, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** El resultado se queda un momento: «Guardado» 1,5 s; el error 4 s (el detalle sale junto a lo pulsado). */
const report = (kind: "ok" | "error") => {
  const result = { kind };
  set({ result });
  setTimeout(() => { if (snapshot.result === result) set({ result: null }); }, kind === "ok" ? 1500 : 4000);
};

/**
 * Marca que este componente está guardando mientras `pending` sea true. Al terminar, `error` (el de la acción) decide
 * si se avisa «Guardado» o «No se ha podido guardar»; con `error === undefined` y sin resultado conocido (formularios
 * que redirigen) no se avisa nada.
 */
export function useSavingSignal(pending: boolean, error?: string | null, reportResult = true) {
  const was = useRef(false);
  useEffect(() => {
    if (pending) {
      was.current = true;
      set({ saving: snapshot.saving + 1 });
      return () => set({ saving: snapshot.saving - 1 });
    }
    if (was.current) {
      was.current = false;
      if (reportResult) report(error ? "error" : "ok");
    }
  }, [pending, error, reportResult]);
}

/** Ruedita de carga (gira solo si la persona no ha pedido reducir el movimiento). */
export const Spinner = ({ size = 16, className = "" }: { size?: number; className?: string }) =>
  <LoaderCircle size={size} aria-hidden className={`motion-safe:animate-spin ${className}`} />;

/**
 * Botón de envío para formularios con `action={accionDeServidor}` directa (cerrar sesión, entrar…): ruedita y
 * desactivado mientras se envía, para no enviarlo dos veces.
 */
export function SubmitButton({ children, className, pendingLabel }: { children: ReactNode; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  useSavingSignal(pending, undefined, false);
  return (
    <button type="submit" className={`${className ?? ""} relative`} disabled={pending} aria-busy={pending}>
      {pending && !pendingLabel ? <><span className="invisible">{children}</span><span className="absolute inset-0 flex items-center justify-center"><Spinner /></span></>
        : pending ? <span className="inline-flex items-center gap-1.5"><Spinner /> {pendingLabel}</span> : children}
    </button>
  );
}

/**
 * Aviso fijo de guardado (abajo) y barra de carga (arriba). Mientras se guarda, el cursor de toda la página pasa a
 * «cargando». Al terminar, el resultado se queda un momento.
 */
export function SavingIndicator() {
  const { saving, result } = useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
  const busy = saving > 0;
  useEffect(() => {
    document.documentElement.classList.toggle("is-saving", busy);
  }, [busy]);
  const show = busy ? "saving" : result?.kind ?? null;
  return (
    <>
      <div aria-hidden className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden ${busy ? "" : "hidden"}`}>
        <div className="h-full w-1/3 bg-accent motion-safe:animate-[saving-bar_1.1s_ease-in-out_infinite]" />
      </div>
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center md:bottom-5">
        {show === "saving" && (
          <span className="inline-flex items-center gap-2 border-2 border-ink bg-ink px-3 py-1.5 text-sm font-semibold text-white shadow-[3px_3px_0_0_var(--color-accent)]">
            <Spinner /> Guardando…
          </span>
        )}
        {show === "ok" && (
          <span className="inline-flex items-center gap-2 border-2 border-ink bg-surface px-3 py-1.5 text-sm font-semibold text-ink shadow-[3px_3px_0_0_var(--color-ink)]">
            <Check size={16} aria-hidden /> Guardado
          </span>
        )}
        {show === "error" && (
          <span className="inline-flex items-center gap-2 border-2 border-st-danger-fg bg-st-danger-bg px-3 py-1.5 text-sm font-semibold text-st-danger-fg">
            <X size={16} aria-hidden /> No se ha podido guardar
          </span>
        )}
      </div>
    </>
  );
}
