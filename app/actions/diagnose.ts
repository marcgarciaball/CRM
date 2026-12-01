"use server";

import { getSessionUserId } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { missingMigrations } from "@/lib/db/migrations";

/**
 * Para la pantalla de error: qué migraciones faltan en la base de datos. Solo con sesión; solo lee el catálogo.
 * Si la propia comprobación falla (sin conexión), devuelve null y la pantalla muestra el aviso genérico.
 */
export async function missingMigrationsAction(): Promise<string[] | null> {
  try {
    const id = await getSessionUserId();
    if (!id) return null;
    return await withUser(id, (q) => missingMigrations(q));
  } catch {
    return null;
  }
}
