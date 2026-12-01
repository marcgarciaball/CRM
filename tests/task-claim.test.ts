import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Driver } from "@/lib/db/types";
import { createTask, setTaskStatus } from "@/lib/services/tasks";
import { as, setupDb, type Clients, type Team } from "./helpers";

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());

const task = (assignee_id: string | null) => as(t.maite, (q) => createTask(q, {
  client_id: c.a, title: "Tarea", assignee_id, due_date: null, priority: "medium", campaign_id: null, deliverable_id: null }));
const assignee = async (id: string) =>
  (await driver.transaction((q) => q<{ assignee_id: string | null }>("select assignee_id from tasks where id = $1", [id])))[0].assignee_id;

describe("una tarea en curso siempre tiene responsable", () => {
  it("quien la pone en curso sin responsable pasa a llevarla", async () => {
    const id = await task(null);
    await as(t.sara, (q) => setTaskStatus(q, id, "in_progress"));
    expect(await assignee(id)).toBe(t.sara);
  });
  it("si ya tiene responsable, no cambia", async () => {
    const id = await task(t.ainhoa);
    await as(t.sara, (q) => setTaskStatus(q, id, "in_progress"));
    expect(await assignee(id)).toBe(t.ainhoa);
  });
  it("otros estados no asignan a nadie", async () => {
    const id = await task(null);
    await as(t.sara, (q) => setTaskStatus(q, id, "blocked"));
    expect(await assignee(id)).toBeNull();
  });
});
