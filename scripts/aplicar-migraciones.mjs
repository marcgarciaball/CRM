// Aplica en la base de datos de producción las migraciones de supabase/migrations/ que aún no están, en orden.
//
//   node --env-file=.env.local scripts/aplicar-migraciones.mjs           → solo dice cuáles faltan
//   node --env-file=.env.local scripts/aplicar-migraciones.mjs --apply   → las aplica (cada una en su transacción)
//
// Cómo sabe si una migración ya está: ejecuta su comprobación de supabase/migration-checks.json (la misma lista que
// usa la pantalla de error de la app). Si una falla, se deshace entera y el script para.
// Sirve también para una base de datos nueva: aplica todas en orden.
import { readFileSync } from "node:fs";
import pg from "pg";

const APPLY = process.argv.includes("--apply");
const MIGRATIONS = JSON.parse(readFileSync(new URL("../supabase/migration-checks.json", import.meta.url), "utf8")).migrations;

if (!process.env.DATABASE_URL) {
  console.error("Falta DATABASE_URL. Ejecuta: node --env-file=.env.local scripts/aplicar-migraciones.mjs");
  process.exit(1);
}
const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: local ? undefined : { rejectUnauthorized: false } });
await client.connect();

let failed = false;
try {
  for (const [file, check] of MIGRATIONS) {
    const [{ ok }] = (await client.query(check)).rows;
    if (ok) { console.log(`✓ ${file} — ya aplicada`); continue; }
    if (!APPLY) { console.log(`· ${file} — FALTA`); continue; }
    const sql = readFileSync(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8");
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("commit");
      console.log(`✓ ${file} — aplicada ahora`);
    } catch (e) {
      await client.query("rollback");
      console.error(`✗ ${file} — error, no se ha aplicado nada de este archivo: ${e.message}`);
      failed = true;
      break;
    }
  }
  if (!APPLY) console.log("\nNo se ha cambiado nada. Para aplicar las que faltan, repite con --apply.");
} finally {
  await client.end();
}
process.exit(failed ? 1 : 0);
