// Limpia las ideas del cliente «Amapola» para la lista nueva (prioridad y esfuerzo como datos, tema corto):
// - «⭐ Entre las 10 prioritarias.» en el texto → prioridad alta, y se quita la línea (se conserva lo que siga).
// - «Esfuerzo: bajo|medio|alto … · Palanca: …» → campo esfuerzo; la línea se queda solo con la palanca y notas.
// - El tema largo («Navidad (12–16 dic)», «Reseñas (Judge.me)») pasa a corto (Navidad, Reseñas…) y el original se
//   guarda como primera línea del texto: «Momento: Navidad (12–16 dic)».
//
//   node --env-file=.env.local scripts/ideas-limpieza.mjs           → solo muestra lo que cambiaría
//   node --env-file=.env.local scripts/ideas-limpieza.mjs --apply   → lo guarda
//
// Se puede ejecutar varias veces: la segunda no cambia nada. Los cambios se hacen como Marc (rol `authenticated`).
import { pathToFileURL } from "node:url";
import pg from "pg";

const MARC = "marcgarciaball@gmail.com";
const EFFORT = { bajo: "low", medio: "medium", alto: "high" };

/** Tema corto a partir del momento largo; null si no se reconoce (se deja como está). */
export function shortTheme(label) {
  if (/^Navidad/.test(label)) return "Navidad";
  if (/^Puente/.test(label)) return "Puente";
  if (/^Reyes|^26 dic – 15 ene/.test(label)) return "Reyes";
  if (/^Enero|enero$/.test(label)) return "Enero";
  if (/^Anuncios/.test(label)) return "Anuncios";
  if (/^Reseñas/.test(label)) return "Reseñas";
  if (/^Pregunta abierta/.test(label)) return "Producto";
  return null;
}

/** Cambios para una idea, o null si ya está limpia. */
export function cleanIdea({ body, target_label, priority, effort }) {
  let lines = body.split("\n");
  let newPriority = priority;
  let newEffort = effort;
  lines = lines.flatMap((line) => {
    const star = /^⭐ Entre las 10 prioritarias\.\s*(.*)$/.exec(line);
    if (star) { newPriority = "high"; return star[1] ? [star[1]] : []; }
    const eff = /^Esfuerzo: (bajo|medio|alto)[^·\n]*?(?: · (.*))?$/.exec(line);
    if (eff) { newEffort = newEffort ?? EFFORT[eff[1]]; return eff[2] ? [eff[2]] : []; }
    return [line];
  });
  const theme = shortTheme(target_label);
  let newLabel = target_label;
  if (theme && theme !== target_label) {
    newLabel = theme;
    // «Reseñas (Judge.me)» no dice nada que el tema y el título no digan ya.
    if (target_label !== "Reseñas (Judge.me)") lines.unshift(`Momento: ${target_label}`);
  }
  const newBody = lines.join("\n").trim();
  if (newBody === body && newLabel === target_label && newPriority === priority && newEffort === effort) return null;
  return { body: newBody, target_label: newLabel, priority: newPriority, effort: newEffort };
}

async function main() {
  const APPLY = process.argv.includes("--apply");
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL. Ejecuta: node --env-file=.env.local scripts/ideas-limpieza.mjs");
    process.exit(1);
  }
  const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: local ? undefined : { rejectUnauthorized: false } });
  await client.connect();
  const q = async (sql, params) => (await client.query(sql, params)).rows;
  try {
    await q("begin");
    const [marc] = await q("select p.id from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = $1 and p.active", [MARC]);
    if (!marc) throw new Error(`No encuentro una cuenta activa de Marc (${MARC}).`);
    const clients = await q(
      `select c.id, c.name from clients c where c.name ilike '%amapola%' and c.archived_at is null
          and exists (select 1 from client_members m where m.client_id = c.id and m.user_id = $1)`, [marc.id]);
    if (clients.length !== 1) throw new Error(clients.length ? "Hay más de un cliente Amapola; no sé cuál usar." : "No encuentro el cliente Amapola.");
    const amapola = clients[0];
    console.log(`Cliente: «${amapola.name}»`);

    const ideas = await q("select id, title, body, target_label, priority, effort from ideas where client_id = $1 order by created_at", [amapola.id]);
    await q("select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)",
      [JSON.stringify({ sub: marc.id, role: "authenticated" })]);
    let changed = 0;
    for (const idea of ideas) {
      const patch = cleanIdea(idea);
      if (!patch) continue;
      changed++;
      const what = [
        patch.priority !== idea.priority && `prioridad ${patch.priority}`,
        patch.effort !== idea.effort && `esfuerzo ${patch.effort}`,
        patch.target_label !== idea.target_label && `tema «${patch.target_label}»`,
      ].filter(Boolean).join(", ");
      console.log(`~ ${idea.title}${what ? ` → ${what}` : " → texto"}`);
      await q("update ideas set body = $2, target_label = $3, priority = $4, effort = $5 where id = $1",
        [idea.id, patch.body, patch.target_label, patch.priority, patch.effort]);
    }
    console.log(`\n${changed} de ${ideas.length} ideas cambian.`);
    if (APPLY) { await q("commit"); console.log("Guardado."); }
    else { await q("rollback"); console.log("Simulación: no se ha guardado nada. Repite con --apply para guardarlo."); }
  } catch (e) {
    await q("rollback").catch(() => {});
    console.error("\nError:", e.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
