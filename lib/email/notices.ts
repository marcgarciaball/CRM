import { noticeText } from "../activity-text";
import { APP_NAME } from "../brand";
import { addDays, formatDate, todayMadrid, type LocalDate } from "../dates";
import type { Driver, Q } from "../db/types";
import { deliverablePath, taskPath } from "../paths";
import { listNotices, type Notice } from "../services/inbox";
import type { Email, Sender } from "./send";

type Person = { id: string; name: string; email: string };
type Item = { client: string; title: string; text: string; href: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Email sencillo: cabecera negra, una lista de elementos enlazados y cómo desactivarlo. */
export function renderEmail(to: string, subject: string, intro: string, sections: { title?: string; items: Item[] }[], site: string): Email {
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#fff;font-family:Helvetica,Arial,sans-serif;color:#0a0a0a">
<div style="background:#0a0a0a;color:#fff;padding:16px 24px;font-size:20px;font-weight:bold">${esc(APP_NAME)}<span style="color:#ff5a00">.</span></div>
<div style="padding:20px 24px;max-width:600px">
<p style="font-size:15px;margin:0 0 16px">${esc(intro)}</p>
${sections.map((s) => `${s.title ? `<p style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#5c5c5c;margin:20px 0 6px">${esc(s.title)}</p>` : ""}
<ul style="list-style:none;padding:0;margin:0;border-top:1px solid #0a0a0a">${s.items.map((i) => `
<li style="border-bottom:1px solid #e5e5e5;padding:10px 0;font-size:14px"><span style="color:#5c5c5c;font-size:12px">${esc(i.client)}</span><br>
<a href="${esc(site + i.href)}" style="color:#0a0a0a;font-weight:bold">${esc(i.title)}</a><br>${esc(i.text)}</li>`).join("")}</ul>`).join("")}
<p style="font-size:12px;color:#5c5c5c;margin-top:24px">Puedes desactivar estos emails en <a href="${esc(site)}/perfil" style="color:#5c5c5c">tu perfil</a>.</p>
</div></body></html>`;
  const text = [intro, ...sections.flatMap((s) => [s.title ? `\n${s.title.toUpperCase()}` : "", ...s.items.map((i) => `- [${i.client}] ${i.title}: ${i.text}\n  ${site}${i.href}`)]),
    `\nPuedes desactivar estos emails en ${site}/perfil`].filter(Boolean).join("\n");
  return { to, subject, html, text };
}

/** Lo que una persona puede ver, con sus permisos (RLS); luego vuelve al rol de la conexión. */
async function asPerson<T>(q: Q, id: string, fn: () => Promise<T>): Promise<T> {
  await q("select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)", [JSON.stringify({ sub: id, role: "authenticated" })]);
  try {
    return await fn();
  } finally {
    await q("reset role");
    await q("select set_config('request.jwt.claims', '', true)");
  }
}

const people = (driver: Driver, column: "email_notices" | "email_digest") =>
  driver.transaction((q) => q<Person>(
    `select p.id, p.display_name as name, u.email from profiles p join auth.users u on u.id = p.id
      where p.active and p.${column} and u.email is not null order by p.id`));

/**
 * Envía a cada persona, en un solo email, lo nuevo de sus Novedades desde el último envío (sin lo que ya ha
 * visto en la app). La fila del perfil queda bloqueada durante el envío: dos envíos a la vez no duplican.
 * Si falla el envío, no se avanza y se reintenta la próxima vez. Devuelve cuántos emails se han enviado.
 */
export async function sendNoticeEmails(driver: Driver, send: Sender, site: string): Promise<number> {
  let sent = 0;
  for (const p of await people(driver, "email_notices")) {
    try {
      await driver.transaction(async (q) => {
        const [{ at }] = await q<{ at: Date }>("select notices_emailed_at as at from profiles where id = $1 for update", [p.id]);
        const notices = (await asPerson(q, p.id, () => listNotices(q, p.id))).filter((n) => n.unread && n.created_at > at);
        if (notices.length === 0) return;
        await send(noticeEmail(p, notices, site));
        const latest = new Date(Math.max(...notices.map((n) => n.created_at.getTime())));
        await q("update profiles set notices_emailed_at = $2 where id = $1", [p.id, latest]);
        sent++;
      });
    } catch (e) {
      console.error(`Aviso por email a ${p.id}:`, e);
    }
  }
  return sent;
}

const noticeHref = (n: Notice) => (n.type === "task" ? taskPath : deliverablePath)(n);

export function noticeEmail(p: Person, notices: Notice[], site: string): Email {
  const items = [...notices].reverse().map((n) => ({ client: n.client_name, title: n.title, text: noticeText(n), href: noticeHref(n) }));
  const subject = notices.length === 1 ? `${items[0].title}: ${items[0].text}`.slice(0, 140) : `${notices.length} novedades en ${APP_NAME}`;
  return renderEmail(p.email, subject, `Hola, ${p.name}. Esto es lo nuevo en tu trabajo:`, [{ items }], site);
}

type Due = { kind: "task" | "deliverable"; id: string; client_id: string; client_name: string; title: string; day: LocalDate | null; status: string };

/** Lo que vence hoy o mañana y lo atrasado de una persona; si es Propiedad, también lo que espera su revisión. */
function dueFor(q: Q, id: string, today: LocalDate): Promise<Due[]> {
  return q<Due>(
    `select 'task' as kind, t.id, t.client_id, cl.name as client_name, t.title, t.due_date::text as day, t.status
       from tasks t join clients cl on cl.id = t.client_id
      where t.assignee_id = $1 and t.status <> 'done' and t.archived_at is null and cl.archived_at is null
        and t.due_date <= $2::date + 1
     union all
     select 'deliverable', d.id, d.client_id, cl.name, d.title, d.planned_date::text, d.status
       from deliverables d join clients cl on cl.id = d.client_id
      where d.owner_id = $1 and d.archived_at is null and cl.archived_at is null
        and d.status not in ('scheduled', 'published', 'discarded', 'on_hold') and d.planned_date <= $2::date + 1
     union all
     select 'deliverable', d.id, d.client_id, cl.name, d.title, null, d.status
       from deliverables d join clients cl on cl.id = d.client_id
       join client_members m on m.client_id = d.client_id and m.user_id = $1 and m.role = 'owner'
      where d.status = 'in_review' and d.archived_at is null and cl.archived_at is null
     order by day nulls first, title`,
    [id, today],
  );
}

/** Resumen de la mañana: una vez al día (lo lanza el cron). Solo a quien tiene algo pendiente. */
export async function sendDigests(driver: Driver, send: Sender, site: string, today: LocalDate = todayMadrid()): Promise<number> {
  let sent = 0;
  const tomorrow = addDays(today, 1);
  for (const p of await people(driver, "email_digest")) {
    try {
      const due = await driver.transaction((q) => asPerson(q, p.id, () => dueFor(q, p.id, today)));
      if (due.length === 0) continue;
      const item = (d: Due) => ({ client: d.client_name, title: d.title, href: (d.kind === "task" ? taskPath : deliverablePath)(d),
        text: d.kind === "task" ? `Tarea${d.day ? ` · vence ${formatDate(d.day)}` : ""}` : d.day ? `Publicación prevista ${formatDate(d.day)}` : "Espera tu revisión" });
      const late = due.filter((d) => d.day !== null && d.day < today);
      const soon = due.filter((d) => d.day === today || d.day === tomorrow);
      const review = due.filter((d) => d.day === null);
      const sections = [
        { title: "Atrasado", items: late.map(item) },
        { title: "Hoy y mañana", items: soon.map(item) },
        { title: "Espera tu revisión", items: review.map(item) },
      ].filter((s) => s.items.length > 0);
      await send(renderEmail(p.email, `Tu día en ${APP_NAME}: ${due.length} ${due.length === 1 ? "cosa pendiente" : "cosas pendientes"}`,
        `Buenos días, ${p.name}. Esto es lo que tienes pendiente:`, sections, site));
      sent++;
    } catch (e) {
      console.error(`Resumen por email a ${p.id}:`, e);
    }
  }
  return sent;
}
