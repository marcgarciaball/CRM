"use client";

import { useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Botón que abre una ventana (`<dialog>` modal) sin cambiar de página. Se cierra con la X, con Escape o pinchando fuera.
 *
 * La ventana se monta en `<body>` (portal) y solo mientras está abierta: si viviera dentro de una fila de tabla, al
 * reordenarse la tabla (p. ej. al cambiar la prioridad) el navegador movería la fila, la ventana dejaría de ser modal y
 * se quedaría pegada debajo de la fila, sin fondo.
 */
export function Modal({ trigger, triggerClassName, triggerLabel, title, children, wide }: {
  trigger: ReactNode; triggerClassName?: string; triggerLabel?: string; title: string; children: ReactNode; wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <>
      <button type="button" className={triggerClassName} aria-label={triggerLabel} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {trigger}
      </button>
      {open && createPortal(
        <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} onClose={() => setOpen(false)} aria-labelledby={titleId}
          onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
          className={`fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] ${wide ? "w-[min(44rem,calc(100vw-1.5rem))]" : "w-[min(34rem,calc(100vw-1.5rem))]"} border-2 border-ink bg-surface p-0 text-ink backdrop:bg-ink/60`}>
          <div className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 id={titleId} className="text-xl font-extrabold tracking-tight">{title}</h2>
              <button type="button" className="btn btn-ghost btn-sm shrink-0" aria-label="Cerrar"
                onClick={(e) => e.currentTarget.closest("dialog")?.close()}><X size={16} aria-hidden /></button>
            </div>
            {children}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
