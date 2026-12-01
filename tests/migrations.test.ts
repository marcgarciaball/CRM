import { readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createPgliteDriver } from "@/lib/db/pglite";
import { MIGRATION_CHECKS, missingMigrations } from "@/lib/db/migrations";
import type { Driver } from "@/lib/db/types";
import { as, setupDb } from "./helpers";

const files = readdirSync(path.join(process.cwd(), "supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
let driver: Driver | undefined;
afterEach(async () => { await driver?.close(); driver = undefined; });

describe("comprobación de migraciones", () => {
  it("cada migración tiene su comprobación, en el mismo orden", () => {
    expect(MIGRATION_CHECKS.map(([f]) => f)).toEqual(files);
  });
  it("con todas aplicadas no falta ninguna", async () => {
    driver = await createPgliteDriver();
    expect(await driver.transaction((q) => missingMigrations(q))).toEqual([]);
  });
  it.each([files[0], "20261122000010_results.sql"])("aplicadas hasta %s, detecta todas las siguientes", async (upTo) => {
    driver = await createPgliteDriver(undefined, { upTo });
    expect(await driver.transaction((q) => missingMigrations(q))).toEqual(files.filter((f) => f > upTo));
  });
  it("funciona con el rol de una persona normal (la pantalla de error la ejecuta así)", async () => {
    const db = await setupDb();
    driver = db.driver;
    expect(await as(db.team.sara, (q) => missingMigrations(q))).toEqual([]);
  });
});
