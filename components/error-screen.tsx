"use client";

import { useEffect, useState } from "react";
import { missingMigrationsAction } from "@/app/actions/diagnose";

/** Pantalla de error: si a la base de datos le faltan migraciones, lo dice y da el comando; si no, aviso genérico. */
export function ErrorScreen({ reset }: { reset: () => void }) {
  // Si la base de datos no tiene alguna migración, lo decimos en vez de culpar a la conexión.
  const [missing, setMissing] = useState<string[] | null>(null);
  useEffect(() => {
    missingMigrationsAction().then(setMissing, () => setMissing(null));
  }, []);

  return (
    <div role="alert" className="mx-auto mt-10 max-w-md border-t-2 border-ink pt-4">
      <p className="eyebrow mb-1">Error</p>
      <h1 className="page-title">No se ha podido cargar</h1>
      {missing && missing.length > 0 ? (
        <div className="mt-3 text-sm">
          <p>La base de datos no está al día: faltan {missing.length === 1 ? "una migración" : `${missing.length} migraciones`}.</p>
          <ul className="mt-2 font-mono text-xs">
            {missing.map((f) => <li key={f}>{f}</li>)}
          </ul>
          <p className="mt-3 text-muted">Quien administra la plataforma debe ejecutar, en la carpeta del proyecto:</p>
          <pre className="mt-2 overflow-x-auto border border-ink bg-subtle p-2 font-mono text-xs">node --env-file=.env.local scripts/aplicar-migraciones.mjs --apply</pre>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Puede ser un problema de conexión. Tus datos guardados no se han perdido.</p>
      )}
      <button type="button" className="btn btn-primary mt-4" onClick={() => reset()}>Reintentar</button>
    </div>
  );
}
