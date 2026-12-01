import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Driver } from "@/lib/db/types";
import { ConflictError } from "@/lib/errors";
import { sortIdeas } from "@/lib/ideas-sort";
import { createIdea, getIdea, isPastMonth, listIdeas, listThemes, setIdeaPriority, setIdeaStatus, updateIdea, type Idea, type IdeaInput } from "@/lib/services/ideas";
import { as, setupDb, type Clients, type Team } from "./helpers";

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());
beforeEach(() => driver.transaction((q) => q("delete from ideas")));

const input = (title: string, target_month: string | null = null, body = "", extra: Partial<IdeaInput> = {}): IdeaInput =>
  ({ title, body, target_month, target_label: "", priority: "medium", effort: null, ...extra });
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
    await as(t.sara, (q) => updateIdea(q, id, 1, { title: "Después", body: "texto", target_month: "2027-02-01", target_label: "San Valentín", priority: "high", effort: "low" }));
    const idea = await as(t.sara, (q) => getIdea(q, id));
    expect(idea).toMatchObject({ title: "Después", body: "texto", target_month: "2027-02-01", target_label: "San Valentín", priority: "high", effort: "low", version: 2, created_by_name: "Sara" });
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

describe("prioridad, tema y orden", () => {
  it("filtra por prioridad y tema, y lista los temas usados", async () => {
    await add(input("A", null, "", { priority: "high", target_label: "Navidad" }));
    await add(input("B", null, "", { target_label: "Reyes" }));
    await add(input("C"));
    expect(await titles({ client: c.a, priority: "high" })).toEqual(["A"]);
    expect(await titles({ client: c.a, theme: "Reyes" })).toEqual(["B"]);
    expect(await titles({ client: c.a, theme: "No existe" })).toEqual([]);
    expect(await as(t.sara, (q) => listThemes(q, c.a))).toEqual(["Navidad", "Reyes"]);
  });

  it("cambia la prioridad", async () => {
    const id = await add(input("A"));
    await as(t.sara, (q) => setIdeaPriority(q, id, "low"));
    expect((await as(t.sara, (q) => getIdea(q, id)))?.priority).toBe("low");
  });

  const idea = (title: string, target_month: string | null, priority: Idea["priority"] = "medium", created = "2026-12-01T10:00:00Z"): Idea => ({
    id: title, client_id: "c", title, body: "", target_month, target_label: "", status: "open", priority, effort: null, version: 1,
    created_by: null, created_by_name: null, created_at: new Date(created), updated_at: new Date(created),
  });
  const order = (ideas: Idea[], key: Parameters<typeof sortIdeas>[1], dir: "asc" | "desc" = "asc") =>
    sortIdeas(ideas, key, dir).map((i) => i.title);

  it("por defecto, por fecha: atrasadas primero, sin fecha al final y prioridad alta antes dentro del mes", () => {
    const ideas = [idea("sin", null, "high"), idea("dic-media", "2026-12-01"), idea("vieja", "2026-10-01"), idea("dic-alta", "2026-12-01", "high"), idea("ene", "2027-01-01")];
    expect(order(ideas, "month")).toEqual(["vieja", "dic-alta", "dic-media", "ene", "sin"]);
    expect(order(ideas, "month", "desc")).toEqual(["ene", "dic-alta", "dic-media", "vieja", "sin"]);
  });

  it("por prioridad y por esfuerzo (sin dato siempre al final)", () => {
    const e = (title: string, effort: Idea["effort"], priority: Idea["priority"] = "medium") => ({ ...idea(title, null, priority), effort });
    const ideas = [e("baja", "high", "low"), e("alta", null, "high"), e("media", "low")];
    expect(order(ideas, "priority")).toEqual(["alta", "media", "baja"]);
    expect(order(ideas, "priority", "desc")).toEqual(["baja", "media", "alta"]);
    expect(order(ideas, "effort")).toEqual(["media", "baja", "alta"]);
    expect(order(ideas, "effort", "desc")).toEqual(["baja", "media", "alta"]);
  });

  it("por título y por tema, alfabético en español (sin tema al final)", () => {
    const t2 = (title: string, target_label: string) => ({ ...idea(title, null), target_label });
    const ideas = [t2("Zeta", "Reyes"), t2("Ábaco", ""), t2("beta", "Navidad")];
    expect(order(ideas, "title")).toEqual(["Ábaco", "beta", "Zeta"]);
    expect(order(ideas, "theme")).toEqual(["beta", "Zeta", "Ábaco"]);
  });

  it("editar sin prioridad la conserva", async () => {
    const id = await add(input("A", null, "", { priority: "high" }));
    await as(t.sara, (q) => updateIdea(q, id, 1, { title: "A2", body: "", target_month: null, target_label: "", effort: null }));
    expect(await as(t.sara, (q) => getIdea(q, id))).toMatchObject({ title: "A2", priority: "high" });
  });
});
