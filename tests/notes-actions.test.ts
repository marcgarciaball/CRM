import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Driver } from "@/lib/db/types";
import { as, setupDb, type Clients, type Team } from "./helpers";

// Las acciones se ejecutan fuera de Next con la persona de `session.user`.
const session = vi.hoisted(() => ({ user: "" }));
const revalidated = vi.hoisted(() => ({ paths: [] as string[][] }));
vi.mock("next/cache", () => ({ revalidatePath: (...a: string[]) => { revalidated.paths.push(a); } }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw Object.assign(new Error("redirect"), { to }); } }));
vi.mock("@/lib/auth", async () => {
  const { withUser } = await import("@/lib/db");
  const { getProfile } = await import("@/lib/services/core");
  return { requireUser: async () => (await withUser(session.user, (q) => getProfile(q, session.user)))! };
});

const { createNoteAction, saveNoteAction } = await import("@/app/actions/notes");
const { getNote } = await import("@/lib/services/notes");

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());
const sys = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => driver.transaction((q) => q<T>(sql, params));
beforeEach(async () => {
  session.user = t.sara;
  revalidated.paths = [];
  await sys("delete from notes");
  await sys("update clients set archived_at = null");
});

const create = async (client: string): Promise<string> => {
  const fd = new FormData();
  fd.set("client_id", client);
  try {
    await createNoteAction(null, fd);
  } catch (e) {
    return (e as { to: string }).to;
  }
  throw new Error("no ha redirigido");
};
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

describe("acciones de notas", () => {
  it("«Nueva nota» crea una weekly de hoy y abre el editor", async () => {
    const to = await create(c.a);
    const id = to.split("/").pop()!;
    expect(to).toBe(`/c/${c.a}/notas/${id}`);
    const note = await as(t.sara, (q) => getNote(q, id));
    expect(note?.title).toMatch(/^Weekly \d{1,2} de \p{L}+$/u);
  });

  it("guardar devuelve la versión nueva y refresca solo las páginas de notas", async () => {
    const id = (await create(c.a)).split("/").pop()!;
    revalidated.paths = [];
    const r1 = await saveNoteAction({ id, version: 1, title: "Weekly", note_date: "2026-12-01", content: doc("uno") });
    expect(r1).toEqual({ ok: true, version: 2 });
    const r2 = await saveNoteAction({ id, version: 2, title: "Weekly", note_date: "2026-12-01", content: doc("dos") });
    expect(r2).toEqual({ ok: true, version: 3 });
    // Sin esto, «Atrás» enseña la nota vieja y el siguiente guardado choca con el propio.
    const paths = [[`/c/${c.a}/notas`], [`/c/${c.a}/notas/${id}`]];
    expect(revalidated.paths).toEqual([...paths, ...paths]);
  });

  it("con una versión vieja avisa de conflicto", async () => {
    const id = (await create(c.a)).split("/").pop()!;
    await saveNoteAction({ id, version: 1, title: "Weekly", note_date: "2026-12-01", content: doc("uno") });
    const r = await saveNoteAction({ id, version: 1, title: "Weekly", note_date: "2026-12-01", content: doc("otro") });
    expect(r).toMatchObject({ conflict: true, error: expect.any(String) });
  });

  it("en un cliente archivado no se guarda", async () => {
    const id = (await create(c.a)).split("/").pop()!;
    await sys("update clients set archived_at = now() where id = $1", [c.a]);
    const r = await saveNoteAction({ id, version: 1, title: "Weekly", note_date: "2026-12-01", content: doc("x") });
    expect(r?.ok).not.toBe(true);
    expect(r?.error).toBeTruthy();
  });

  it("datos que no son de una nota dan error", async () => {
    const r = await saveNoteAction({ id: "x", version: 1, title: "a", note_date: "2026-12-01", content: doc("x") });
    expect(r?.error).toBeTruthy();
  });
});
