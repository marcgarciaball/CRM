import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Driver } from "@/lib/db/types";
import { ConflictError } from "@/lib/errors";
import { createIdea, getIdea, isPastMonth, listIdeas, setIdeaStatus, updateIdea, type IdeaInput } from "@/lib/services/ideas";
import { as, setupDb, type Clients, type Team } from "./helpers";

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());
beforeEach(() => driver.transaction((q) => q("delete from ideas")));

const input = (title: string, target_month: string | null = null, body = ""): IdeaInput => ({ title, body, target_month, target_label: "" });
const add = (i: IdeaInput) => as(t.sara, (q) => createIdea(q, c.a, i));
const titles = (f: Parameters<typeof listIdeas>[1]) => as(t.sara, (q) => listIdeas(q, f)).then((r) => r.map((i) => i.title));

describe("lista de ideas", () => {
  it("ordena pendientes por mes, sin mes al final", async () => {
    await add(input("Marzo", "2027-03-01"));
    await add(input("Sin fecha"));
    await add(input("Febrero", "2027-02-01"));
    expect(await titles({ client: c.a })).toEqual(["Febrero", "Marzo", "Sin fecha"]);
  });

  it("por defecto solo pendientes", async () => {
    const marzo = await add(input("Marzo", "2027-03-01"));
    await add(input("Sin fecha"));
    await add(input("Febrero", "2027-02-01"));
    await as(t.sara, (q) => setIdeaStatus(q, marzo, "used"));
    expect(await titles({ client: c.a })).toEqual(["Febrero", "Sin fecha"]);
    expect(await titles({ client: c.a, status: "used" })).toEqual(["Marzo"]);
    expect(await titles({ client: c.a, status: "all" })).toEqual(["Febrero", "Sin fecha", "Marzo"]);
  });

  it("busca en título y texto", async () => {
    await add(input("Navidad", null, "reel en el obrador"));
    await add(input("Otra"));
    expect(await titles({ client: c.a, search: "OBRADOR" })).toEqual(["Navidad"]);
  });

  it("no ve ideas de otro cliente", async () => {
    const id = await add(input("Secreta"));
    expect(await as(t.lonely, (q) => getIdea(q, id))).toBeNull();
    expect(await as(t.ecommerce, (q) => listIdeas(q, { client: c.b }))).toEqual([]);
  });
});

describe("editar", () => {
  it("guarda los cambios", async () => {
    const id = await add(input("Antes"));
    await as(t.sara, (q) => updateIdea(q, id, 1, { title: "Después", body: "texto", target_month: "2027-02-01", target_label: "San Valentín" }));
    const idea = await as(t.sara, (q) => getIdea(q, id));
    expect(idea).toMatchObject({ title: "Después", body: "texto", target_month: "2027-02-01", target_label: "San Valentín", version: 2, created_by_name: "Sara" });
  });

  it("conflicto de versión", async () => {
    const id = await add(input("Idea"));
    await as(t.sara, (q) => updateIdea(q, id, 1, input("Uno")));
    await expect(as(t.maite, (q) => updateIdea(q, id, 1, input("Dos")))).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("isPastMonth", () => {
  it("compara por mes", () => {
    expect(isPastMonth("2026-11-01", "2026-12-01")).toBe(true);
    expect(isPastMonth("2026-12-01", "2026-12-15")).toBe(false);
    expect(isPastMonth("2027-01-01", "2026-12-15")).toBe(false);
    expect(isPastMonth(null, "2026-12-15")).toBe(false);
  });
});

describe("mes del formulario", () => {
  const fd = (v: string) => { const f = new FormData(); f.set("month", v); return f; };
  it("vacío es sin fecha; YYYY-MM es el día 1; lo demás, error", async () => {
    const { optMonth } = await import("@/lib/form");
    expect(optMonth(fd(""), "month")).toBeNull();
    expect(optMonth(fd("2027-02"), "month")).toBe("2027-02-01");
    expect(() => optMonth(fd("2026-13"), "month")).toThrow("El mes no es válido.");
    expect(() => optMonth(fd("febrero"), "month")).toThrow("El mes no es válido.");
  });
});
