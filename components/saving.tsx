"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { LoaderCircle } from "lucide-react";

// Cuántas acciones se están guardando ahora mismo en toda la página. Cada componente con una acción de servidor
// avisa con `useSavingSignal(pending)` y `SavingIndicator` lo enseña.
let saving = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Marca que este componente está guardando mientras `pending` sea true. */
export function useSavingSignal(pending: boolean) {
  useEffect(() => {
    if (!pending) return;
    saving++;
    emit();
    return () => { saving--; emit(); };
  }, [pending]);
}

/** Ruedita de carga (gira solo si la persona no ha pedido reducir el movimiento). */
export const Spinner = ({ size = 16, className = "" }: { size?: number; className?: string }) =>
  <LoaderCircle size={size} aria-hidden className={`motion-safe:animate-spin ${className}`} />;

/**
 * «Guardando…» fijo abajo mientras alguna acción está escribiendo en la base de datos. Aparece tras un instante para
 * no parpadear en los guardados rápidos.
 */
export function SavingIndicator() {
  const busy = useSyncExternalStore(subscribe, () => saving > 0, () => false);
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setDelayed(true), 150);
    return () => { clearTimeout(t); setDelayed(false); };
  }, [busy]);
  const visible = busy && delayed;
  return (
    <div role="status" aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center transition-opacity md:bottom-5 ${visible ? "opacity-100" : "opacity-0"}`}>
      {visible && (
        <span className="inline-flex items-center gap-2 border-2 border-ink bg-ink px-3 py-1.5 text-sm font-semibold text-white shadow-[3px_3px_0_0_var(--color-accent)]">
          <Spinner /> Guardando…
        </span>
      )}
    </div>
  );
}
