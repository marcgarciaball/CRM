import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Driver } from "@/lib/db/types";
import type { Email } from "@/lib/email/send";
import { sendDigests, sendNoticeEmails } from "@/lib/email/notices";
import { addDays, todayMadrid } from "@/lib/dates";
import { markNoticesSeen } from "@/lib/services/inbox";
import { createTask } from "@/lib/services/tasks";
import { as, setupDb, type Clients, type Team } from "./helpers";

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());

const SITE = "https://crm.example";
let outbox: Email[] = [];
const send = async (e: Email) => { outbox.push(e); };
const sys = (sql: string, params: unknown[] = []) => driver.transaction((q) => q(sql, params));
beforeEach(async () => {
  outbox = [];
  // Empieza cada prueba sin pendientes: lo anterior se archiva (deja de salir en Novedades). La marca de envío va un
  // segundo atrás: PGlite cuenta en milisegundos y una tarea creada en el mismo milisegundo quedaría fuera.
  await sys("update tasks set archived_at = now() where archived_at is null");
  await sys("update profiles set notices_emailed_at = now() - interval '1 second', email_notices = true, email_digest = true, notifications_seen_at = now() - interval '1 day'");
});
const task = (title: string, assignee: string, due: string | null = null) => as(t.maite, (q) => createTask(q, {
  client_id: c.a, title, assignee_id: assignee, due_date: due, priority: "medium", campaign_id: null, deliverable_id: null }));

describe("avisos al momento", () => {
  it("una tarea asignada llega a quien la recibe, no a quien la asigna; y solo una vez", async () => {
    await task("Copy newsletter", t.sara);
    expect(await sendNoticeEmails(driver, send, SITE)).toBe(1);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe("sara@test.invalid");
    expect(outbox[0].subject).toContain("Copy newsletter");
    expect(outbox[0].html).toContain(`${SITE}/c/${c.a}/trabajo/tareas/`);
    expect(outbox[0].text).toContain("Maite te asignó esta tarea");
    expect(await sendNoticeEmails(driver, send, SITE)).toBe(0);
  });

  it("varias novedades van juntas en un email", async () => {
    await task("Uno", t.sara);
    await task("Dos", t.sara);
    await sendNoticeEmails(driver, send, SITE);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].subject).toBe("2 novedades en Workspace");
  });

  it("no se envía a quien lo ha desactivado ni lo que ya ha visto en la app", async () => {
    await sys("update profiles set email_notices = false where id = $1", [t.sara]);
    await task("Desactivado", t.sara);
    await task("Ya visto", t.ainhoa);
    await as(t.ainhoa, (q) => markNoticesSeen(q, t.ainhoa));
    expect(await sendNoticeEmails(driver, send, SITE)).toBe(0);
  });

  it("si el envío falla, se reintenta la próxima vez", async () => {
    await task("Reintento", t.sara);
    expect(await sendNoticeEmails(driver, async () => { throw new Error("caído"); }, SITE)).toBe(0);
    expect(await sendNoticeEmails(driver, send, SITE)).toBe(1);
  });
});

describe("resumen de la mañana", () => {
  it("lo atrasado, lo de hoy y mañana y lo que espera revisión; nada a quien no tiene pendientes", async () => {
    const today = todayMadrid();
    await task("Atrasada", t.sara, addDays(today, -2));
    await task("Para mañana", t.sara, addDays(today, 1));
    await task("Lejana", t.sara, addDays(today, 10));
    await sendDigests(driver, send, SITE, today);
    const sara = outbox.filter((e) => e.to === "sara@test.invalid");
    expect(sara).toHaveLength(1);
    expect(sara[0].text).toMatch(/ATRASADO[\s\S]*Atrasada[\s\S]*HOY Y MAÑANA[\s\S]*Para mañana/);
    expect(sara[0].text).not.toContain("Lejana");
    expect(outbox.some((e) => e.to === "lonely@test.invalid")).toBe(false);
  });
  it("respeta quien lo ha desactivado", async () => {
    await sys("update profiles set email_digest = false where id = $1", [t.sara]);
    await task("Hoy", t.sara, todayMadrid());
    await sendDigests(driver, send, SITE);
    expect(outbox.some((e) => e.to === "sara@test.invalid")).toBe(false);
  });
});
