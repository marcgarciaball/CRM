"use client";

import { useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

const DIALOG = "fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] border-2 border-ink bg-surface p-0 text-ink backdrop:bg-ink/60";
const closeDialog = (el: Element) => el.closest("dialog")?.close();

/** `<dialog>` modal que se abre al montarse. Se cierra con la X, con Escape o pinchando fuera; `onClose` decide qué pasa después. */
function Dialog({ onClose, labelledBy, label, width, children }: {
  onClose: () => void; labelledBy?: string; label?: string; width: string; children: ReactNode;
}) {
  return (
    <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} onClose={onClose} aria-labelledby={labelledBy} aria-label={label}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className={`${DIALOG} ${width}`}>
      {children}
    </dialog>
  );
}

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
        <Dialog onClose={() => setOpen(false)} labelledBy={titleId} width={wide ? "w-[min(44rem,calc(100vw-1.5rem))]" : "w-[min(34rem,calc(100vw-1.5rem))]"}>
          <div className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 id={titleId} className="text-xl font-extrabold tracking-tight">{title}</h2>
              <button type="button" className="btn btn-ghost btn-sm shrink-0" aria-label="Cerrar"
                onClick={(e) => closeDialog(e.currentTarget)}><X size={16} aria-hidden /></button>
            </div>
            {children}
          </div>
        </Dialog>,
        document.body,
      )}
    </>
  );
}

/**
 * Ventana de una ruta interceptada (`@modal`): la página que hay debajo sigue ahí y la URL es la del registro. Cerrarla
 * es volver atrás. El título lo pone el contenido (`labelledBy`).
 */
export function RouteModal({ children, labelledBy, label, wide = true }: { children: ReactNode; labelledBy?: string; label?: string; wide?: boolean }) {
  const router = useRouter();
  return (
    <Dialog onClose={() => router.back()} labelledBy={labelledBy} label={label}
      width={wide ? "w-[min(68rem,calc(100vw-1.5rem))]" : "w-[min(44rem,calc(100vw-1.5rem))]"}>
      <div className="relative p-5 sm:p-6">
        <button type="button" className="btn btn-ghost btn-sm absolute top-4 right-4" aria-label="Cerrar"
          onClick={(e) => closeDialog(e.currentTarget)}><X size={16} aria-hidden /></button>
        {children}
      </div>
    </Dialog>
  );
}
