import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Driver } from "@/lib/db/types";
import { ConflictError } from "@/lib/errors";
import { createNote, getNote, listNotes, saveNote } from "@/lib/services/notes";
import { as, setupDb, type Clients, type Team } from "./helpers";

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());
beforeEach(() => driver.transaction((q) => q("delete from notes")));

const add = (title: string, note_date: string) => as(t.sara, (q) => createNote(q, c.a, { title, note_date }));
const titles = (search?: string) => as(t.sara, (q) => listNotes(q, { client: c.a, search })).then((r) => r.map((n) => n.title));
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

describe("notas", () => {
  it("lista la más reciente primero", async () => {
    await add("Weekly 17", "2026-11-17");
    await add("Weekly 1", "2026-12-01");
    await add("Weekly 24", "2026-11-24");
    expect(await titles()).toEqual(["Weekly 1", "Weekly 24", "Weekly 17"]);
  });

  it("guardar sube la versión, guarda el texto y lo encuentra el buscador", async () => {
    const id = await add("Weekly", "2026-12-01");
    await add("Otra", "2026-12-01");
    const v = await as(t.sara, (q) => saveNote(q, id, 1, { title: "Weekly diciembre", note_date: "2026-12-02", content: doc("Reel del obrador") }));
    expect(v).toBe(2);
    const note = await as(t.sara, (q) => getNote(q, id));
    expect(note).toMatchObject({ title: "Weekly diciembre", note_date: "2026-12-02", content_text: "Reel del obrador", version: 2, updated_by_name: expect.any(String) });
    expect(await titles("OBRADOR")).toEqual(["Weekly diciembre"]);
    const [item] = await as(t.sara, (q) => listNotes(q, { client: c.a, search: "obrador" }));
    expect(item.excerpt).toBe("Reel del obrador");
  });

  it("con una versión vieja no pisa lo de otra persona", async () => {
    const id = await add("Weekly", "2026-12-01");
    await as(t.maite, (q) => saveNote(q, id, 1, { title: "Weekly", note_date: "2026-12-01", content: doc("Maite") }));
    await expect(as(t.sara, (q) => saveNote(q, id, 1, { title: "Weekly", note_date: "2026-12-01", content: doc("Sara") }))).rejects.toBeInstanceOf(ConflictError);
    expect((await as(t.sara, (q) => getNote(q, id)))?.content_text).toBe("Maite");
  });

  it("limpia el contenido antes de guardarlo", async () => {
    const id = await add("Weekly", "2026-12-01");
    await as(t.sara, (q) => saveNote(q, id, 1, { title: "Weekly", note_date: "2026-12-01", content: { type: "doc", content: [{ type: "script", text: "x" }] } }));
    expect((await as(t.sara, (q) => getNote(q, id)))?.content).toEqual({ type: "doc", content: [] });
  });

  it("título vacío o fecha mal no se guardan", async () => {
    const id = await add("Weekly", "2026-12-01");
    await expect(as(t.sara, (q) => saveNote(q, id, 1, { title: " ", note_date: "2026-12-01", content: doc("x") }))).rejects.toThrow();
    await expect(as(t.sara, (q) => saveNote(q, id, 1, { title: "a", note_date: "ayer", content: doc("x") }))).rejects.toThrow();
  });

  it("no ve notas de otro cliente", async () => {
    const id = await add("Secreta", "2026-12-01");
    expect(await as(t.lonely, (q) => getNote(q, id))).toBeNull();
    expect(await as(t.ecommerce, (q) => listNotes(q, { client: c.b }))).toEqual([]);
  });
});
