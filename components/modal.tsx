"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Botón que abre una ventana (`<dialog>` modal) sin cambiar de página. El contenido solo se monta mientras está abierta.
 * Se cierra con la X, con Escape o pinchando fuera.
 */
export function Modal({ trigger, triggerClassName, triggerLabel, title, children, wide }: {
  trigger: ReactNode; triggerClassName?: string; triggerLabel?: string; title: string; children: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <>
      <button type="button" className={triggerClassName} aria-label={triggerLabel} aria-haspopup="dialog"
        onClick={() => { setOpen(true); ref.current?.showModal(); }}>
        {trigger}
      </button>
      <dialog ref={ref} onClose={() => setOpen(false)} aria-labelledby={titleId}
        onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}
        className={`m-auto max-h-[calc(100dvh-1.5rem)] ${wide ? "w-[min(44rem,calc(100vw-1.5rem))]" : "w-[min(34rem,calc(100vw-1.5rem))]"} border-2 border-ink bg-surface p-0 text-ink backdrop:bg-ink/60`}>
        {open && (
          <div className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 id={titleId} className="text-xl font-extrabold tracking-tight">{title}</h2>
              <button type="button" className="btn btn-ghost btn-sm shrink-0" aria-label="Cerrar" onClick={() => ref.current?.close()}><X size={16} aria-hidden /></button>
            </div>
            {children}
          </div>
        )}
      </dialog>
    </>
  );
}
