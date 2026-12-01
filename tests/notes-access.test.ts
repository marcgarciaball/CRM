import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Driver } from "@/lib/db/types";
import { as, setupDb, type Clients, type Team } from "./helpers";

// Reglas de acceso de la tabla de notas.
let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());
const sys = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => driver.transaction((q) => q<T>(sql, params));
beforeEach(async () => {
  await sys("delete from notes");
  await sys("update clients set archived_at = null");
});

const addNote = (user: string, client: string, title = "Weekly") =>
  as(user, (q) => q<{ id: string }>("insert into notes (client_id, title) values ($1, $2) returning id", [client, title])).then((r) => r[0].id);
const count = (user: string, client: string) =>
  as(user, (q) => q<{ n: number }>("select count(*)::int as n from notes where client_id = $1", [client])).then((r) => r[0].n);

describe("notas", () => {
  it("lo ven y lo escriben las personas del cliente, nadie más", async () => {
    await addNote(t.sara, c.a);
    expect(await count(t.elisa, c.a)).toBe(1);
    expect(await count(t.lonely, c.a)).toBe(0);
    expect(await count(t.sara, c.b)).toBe(0);
  });

  it("no se escribe en un cliente ajeno", async () => {
    await expect(addNote(t.sara, c.b)).rejects.toThrow();
  });

  it("solo la Propiedad borra", async () => {
    await addNote(t.sara, c.a);
    await as(t.sara, (q) => q("delete from notes where client_id = $1", [c.a]));
    expect(await count(t.maite, c.a)).toBe(1);
    await as(t.maite, (q) => q("delete from notes where client_id = $1", [c.a]));
    expect(await count(t.maite, c.a)).toBe(0);
  });

  it("un cliente archivado es de solo lectura", async () => {
    const id = await addNote(t.maite, c.a);
    await sys("update clients set archived_at = now() where id = $1", [c.a]);
    await expect(addNote(t.maite, c.a, "Otra")).rejects.toThrow();
    const rows = await as(t.maite, (q) => q("update notes set title = 'Cambio' where id = $1 returning id", [id]));
    expect(rows).toHaveLength(0);
  });

  it("no cambia de cliente", async () => {
    const id = await addNote(t.ecommerce, c.a);
    await expect(as(t.ecommerce, (q) => q("update notes set client_id = $2 where id = $1", [id, c.b]))).rejects.toThrow();
  });

  it("guarda autor, quién la cambió y sube la versión", async () => {
    const id = await addNote(t.sara, c.a);
    type Row = { created_by: string; updated_by: string; version: number };
    const [a] = await sys<Row>("select created_by, updated_by, version from notes where id = $1", [id]);
    expect(a).toEqual({ created_by: t.sara, updated_by: t.sara, version: 1 });
    await as(t.maite, (q) => q("update notes set title = 'Cambio', created_by = $2 where id = $1", [id, t.maite]));
    const [b] = await sys<Row>("select created_by, updated_by, version from notes where id = $1", [id]);
    expect(b).toEqual({ created_by: t.sara, updated_by: t.maite, version: 2 });
  });

  it("el título no puede estar vacío y el documento empieza vacío", async () => {
    await expect(addNote(t.maite, c.a, "")).rejects.toThrow();
    const [row] = await as(t.maite, (q) => q<{ content: unknown; content_text: string; note_date: string }>(
      "insert into notes (client_id, title) values ($1, 'x') returning content, content_text, note_date::text", [c.a]));
    expect(row.content).toEqual({ type: "doc", content: [] });
    expect(row.content_text).toBe("");
    expect(row.note_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
