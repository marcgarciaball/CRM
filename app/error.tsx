"use client";

import { ErrorScreen } from "@/components/error-screen";

/**
 * Errores fuera de las pantallas de un cliente, también en el propio marco de la app (`(app)/layout`, que carga las
 * Novedades de la barra lateral): sin esto, un fallo ahí deja la página genérica de Next en inglés.
 */
export default function RootError({ reset }: { error: Error; reset: () => void }) {
  return <div className="px-4"><ErrorScreen reset={reset} /></div>;
}
