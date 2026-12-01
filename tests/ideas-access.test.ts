import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Driver } from "@/lib/db/types";
import { as, setupDb, type Clients, type Team } from "./helpers";

// Reglas de acceso de la tabla de ideas.
let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());
const sys = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => driver.transaction((q) => q<T>(sql, params));
beforeEach(async () => {
  await sys("delete from ideas");
  await sys("update clients set archived_at = null");
});

const addIdea = (user: string, client: string, title = "Reel del obrador") =>
  as(user, (q) => q<{ id: string }>("insert into ideas (client_id, title) values ($1, $2) returning id", [client, title])).then((r) => r[0].id);
const count = (user: string, client: string) =>
  as(user, (q) => q<{ n: number }>("select count(*)::int as n from ideas where client_id = $1", [client])).then((r) => r[0].n);

describe("ideas", () => {
  it("lo ven y lo escriben las personas del cliente, nadie más", async () => {
    await addIdea(t.sara, c.a);
    expect(await count(t.elisa, c.a)).toBe(1);
    expect(await count(t.lonely, c.a)).toBe(0);
    expect(await count(t.sara, c.b)).toBe(0);
  });

  it("no se escribe en un cliente ajeno", async () => {
    await expect(addIdea(t.sara, c.b)).rejects.toThrow();
  });

  it("solo la Propiedad borra", async () => {
    await addIdea(t.sara, c.a);
    await as(t.sara, (q) => q("delete from ideas where client_id = $1", [c.a]));
    expect(await count(t.maite, c.a)).toBe(1);
    await as(t.maite, (q) => q("delete from ideas where client_id = $1", [c.a]));
    expect(await count(t.maite, c.a)).toBe(0);
  });

  it("un cliente archivado es de solo lectura", async () => {
    const id = await addIdea(t.maite, c.a);
    await sys("update clients set archived_at = now() where id = $1", [c.a]);
    await expect(addIdea(t.maite, c.a, "Otra")).rejects.toThrow();
    const rows = await as(t.maite, (q) => q("update ideas set title = 'Cambio' where id = $1 returning id", [id]));
    expect(rows).toHaveLength(0);
    expect(await count(t.maite, c.a)).toBe(1);
  });

  it("no cambia de cliente", async () => {
    const id = await addIdea(t.ecommerce, c.a);
    await expect(as(t.ecommerce, (q) => q("update ideas set client_id = $2 where id = $1", [id, c.b]))).rejects.toThrow();
  });

  it("guarda autor y sube la versión", async () => {
    const id = await addIdea(t.sara, c.a);
    const [a] = await sys<{ created_by: string; version: number }>("select created_by, version from ideas where id = $1", [id]);
    expect(a).toEqual({ created_by: t.sara, version: 1 });
    await as(t.maite, (q) => q("update ideas set title = 'Cambio' where id = $1", [id]));
    const [b] = await sys<{ created_by: string; version: number }>("select created_by, version from ideas where id = $1", [id]);
    expect(b).toEqual({ created_by: t.sara, version: 2 });
  });

  it("el mes es día 1 y el estado es válido", async () => {
    await expect(as(t.maite, (q) => q("insert into ideas (client_id, title, target_month) values ($1, 'x', '2027-02-15')", [c.a]))).rejects.toThrow();
    await expect(as(t.maite, (q) => q("insert into ideas (client_id, title, status) values ($1, 'x', 'x')", [c.a]))).rejects.toThrow();
    await expect(as(t.maite, (q) => q("insert into ideas (client_id, title, priority) values ($1, 'x', 'urgent')", [c.a]))).rejects.toThrow();
    await expect(as(t.maite, (q) => q("insert into ideas (client_id, title, effort) values ($1, 'x', 'x')", [c.a]))).rejects.toThrow();
    const [row] = await as(t.maite, (q) => q<{ priority: string; effort: string | null }>("insert into ideas (client_id, title) values ($1, 'x') returning priority, effort", [c.a]));
    expect(row).toEqual({ priority: "medium", effort: null });
  });
});
