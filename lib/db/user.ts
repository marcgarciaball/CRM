import type { Driver, Q } from "./types";

/**
 * Ejecuta `fn` en una transacción como el usuario indicado: rol `authenticated`
 * y `auth.uid()` = userId, de modo que RLS y los triggers aplican siempre.
 */
export function runAsUser<T>(driver: Driver, userId: string, fn: (q: Q) => Promise<T>): Promise<T> {
  return driver.transaction(async (q) => {
    await q("select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)", [
      JSON.stringify({ sub: userId, role: "authenticated" }),
    ]);
    return fn(q);
  });
}

/** Transacción sin sesión (rol `anon`, `auth.uid()` nulo): solo puede llamar a las funciones públicas del enlace de revisión. */
export function runAsGuest<T>(driver: Driver, fn: (q: Q) => Promise<T>): Promise<T> {
  return driver.transaction(async (q) => {
    await q("select set_config('request.jwt.claims', '', true), set_config('role', 'anon', true)");
    return fn(q);
  });
}
