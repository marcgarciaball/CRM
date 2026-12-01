// Banco de ideas de Navidad, Reyes y enero 2027 (lluvia de ideas del 1 de diciembre de 2026) y de reseñas (Judge.me),
// guardado en la pestaña Ideas del cliente «Amapola», como ideas pendientes creadas por Marc.
//
//   node --env-file=.env.local scripts/ideas-navidad-2027.mjs           → solo muestra lo que haría
//   node --env-file=.env.local scripts/ideas-navidad-2027.mjs --apply   → lo escribe en la base de datos
//
// Se puede ejecutar varias veces: no repite una idea con el mismo título en el mismo cliente.
// Se crean como si las creara Marc (rol `authenticated`), así que pasan por RLS y triggers igual que desde la app.
import pg from "pg";

const APPLY = process.argv.includes("--apply");
const MARC = "marcgarciaball@gmail.com";

const TOP = "⭐ Entre las 10 prioritarias.";
const NO_DTO = "Sin descuentos: cualquier regalo con la compra lo confirma Marc antes.";

// [título, mes (YYYY-MM o null), momento, texto]
const IDEAS = [
  // ── Navidad (1–16 dic) ──
  ["Cuenta atrás hasta el 16 en todas partes", "2026-12", "Navidad (1–16 dic)",
    `${TOP}\nEsfuerzo: bajo · Palanca: conversión.\n- Dónde: barra, ficha de producto (junto al botón), emails y anuncios.\n- En los anuncios de Black Friday, cambiar el «-20 %» por «Quedan 5 días».\n- Últimos 3 días, un mensaje distinto cada día: «Quedan 3 días», «Pasado mañana se acaba», «Hoy es el último día».`],
  ["«Hecho a mano y aún a tiempo»", "2026-12", "Navidad (12–16 dic)",
    "Esfuerzo: bajo · Palanca: conversión.\n- Sacar partido de los 2–3 días de producción.\n- Copy: «Las tiendas grandes ya han cerrado pedidos. Nosotros lo hacemos a mano y todavía llegamos.»\n- Sirve sobre todo del 12 al 16."],
  ["Contador del taller en Instagram", "2026-12", "Navidad (10–16 dic)",
    "Esfuerzo: bajo · Palanca: tráfico nuevo.\n- Story diaria: «Hoy salen 84 pedidos 🧵».\n- Prueba social y urgencia; enseña el hecho a mano sin explicarlo."],
  ["Primera Navidad del bebé", "2026-12", "Navidad",
    `${TOP}\nEsfuerzo: bajo · Palanca: tráfico nuevo, pedido medio. Idea de Marc; detalle en el plan Q4 (6b).\n- Marco doble con el nombre y «Mi primera Navidad 2026».\n- Dos compradores: los padres, para guardarlo, y abuelos, tíos y padrinos, para regalar.`],
  ["El dibujo de tu peque, revelado en tela", "2026-12", "Navidad · regalo de profes",
    `${TOP}\nEsfuerzo: bajo · Palanca: tráfico nuevo.\n- El dibujo se fotografía y se revela en tela o en tablita con clip.\n- Para abuelos, padres y profes: el trimestre acaba hacia el 22 de diciembre.\n- Encaja con la pestaña «Profes» y con «Cuadro infantil».\n- Copy: «Su obra de arte, para siempre.»`],
  ["Amigo invisible por menos de 20 €", "2026-12", "Navidad (lanzar ya)",
    "Esfuerzo: bajo · Palanca: tráfico nuevo.\nYa hay pestaña; faltan el anuncio y el email.\n- Revelado nota en botella (7 €): «Un mensaje en una botella».\n- Revelado fotomatón (15 €): «La foto de la cena de empresa del año pasado».\n- Tablita con clip (desde 15 €): «La foto que os une».\nLos amigos invisibles de empresa se hacen del 12 al 20 de diciembre."],
  ["Para quien tiene perro (o gato)", "2026-12", "Navidad",
    "Esfuerzo: medio · Palanca: tráfico nuevo.\n- Las mascotas son de las fotos más compartidas del móvil.\n- Pestaña nueva o conjunto de anuncios propio: «Su foto favorita de Coco, en tela».\n- Público muy fácil de segmentar en Meta."],
  ["Para los abuelos que no tienen Instagram", "2026-12", "Navidad",
    "Esfuerzo: bajo · Palanca: tráfico nuevo.\n- Copy: «Tu abuela no ve tus stories. Pero sí colgaría esto en el salón.»\n- Humor con verdad; sirve para los emails de mamá y abuelos."],
  ["Los que no van a estar en la mesa", "2026-12", "Navidad · solo orgánico",
    "Esfuerzo: medio · Palanca: tráfico nuevo. ⚠️ Tema delicado.\n- Un recuerdo de alguien que ya no está o que vive lejos.\n- Tono delicado, nada lacrimógeno.\n- Mejor en orgánico (reel o post con la historia real de un cliente, con permiso) que en anuncios."],
  ["«Añade una copia» en el carrito", "2026-12", "Navidad y Reyes",
    `${TOP}\nEsfuerzo: medio · Palanca: pedido medio.\n- La foto ya está subida: una segunda unidad no le cuesta nada al cliente.\n- Copy: «¿Una para ti y otra para los abuelos?»\n- Un pedido de 43 € pasa del umbral de envío gratis (60 €).`],
  ["«Uno para cada uno»", "2026-12", "Navidad",
    "Esfuerzo: bajo · Palanca: pedido medio. Ya está en el plan.\n- La misma foto de familia para cada hermano o tío.\n- Email y anuncios con 3–4 tablitas en fila."],
  ["Complementos de menos de 10 € para llegar al envío gratis", "2026-12", "Navidad",
    "Esfuerzo: bajo · Palanca: pedido medio.\n- La barra de envío gratis muestra «Te faltan 12 €» y propone botellita (7 €) o tablita sin revelado (5 €).\n- Botellitas como complemento, no en anuncios (ya decidido)."],
  ["Envoltorio de regalo con tarjeta escrita a mano", "2026-12", "Navidad · falta el precio",
    "Esfuerzo: medio · Palanca: pedido medio.\n- Lo más «Amapola» que hay.\n- Se puede añadir una foto del envoltorio en el carrito.\n- Pendiente: decidir el precio."],
  ["Adorno de árbol con foto en tela", "2026-12", "Navidad · producto nuevo",
    "Esfuerzo: alto (producto nuevo) · Palanca: pedido medio, tráfico nuevo.\n- Mini revelado redondo o cuadrado con cordel, de unos 8–12 €.\n- Complemento del carrito y regalo de amigo invisible.\n- Pregunta abierta: ¿da tiempo a probarlo? Si no llega para 2026, apuntarlo para octubre de 2027."],
  ["«Ya tienes el tuyo, ¿y los abuelos?»", "2026-12", "Navidad · clientes de noviembre",
    `${TOP}\nEsfuerzo: bajo · Palanca: repetición, reseñas. Ya está en el plan.\n- Email a los 588 clientes nuevos de noviembre, cuando ya hayan recibido su pedido.\n- En el mismo email, pedir la reseña con foto.`],
  ["Sorteo «La historia detrás de tu foto»", "2026-12", "Navidad · Instagram",
    "Esfuerzo: medio · Palanca: tráfico nuevo, reseñas.\n- Comenta o manda la foto y su historia.\n- Premio: un marco doble de madera.\n- Da contenido de clientes para anuncios, suscriptores y alcance.\n- No es descuento, es un premio."],

  // ── El puente (17–24 dic) ──
  ["Tarjeta regalo: «llega al instante»", "2026-12", "Puente (17–24 dic)",
    "Esfuerzo: bajo · Palanca: conversión.\n- Ya no llega producto físico para Navidad.\n- Copy: «Regálale que elija su foto.»\n- Hero y anuncios desde el 17."],
  ["«Llega para Reyes»", "2026-12", "Puente (17–24 dic)",
    "Esfuerzo: bajo · Palanca: conversión.\n- La misma campaña de producto, con la fecha de Reyes en lugar de la de Navidad.\n- Envío estándar hasta el 27 de diciembre y exprés hasta el 31."],
  ["Tarjeta regalo para imprimir", "2026-12", "Puente y Reyes",
    "Esfuerzo: medio · Palanca: conversión.\n- PDF bonito con estética de tela y clip, para imprimir y meter en un sobre.\n- Para Reyes cambia a «Para meter en el zapato» (ver «Tarjeta regalo para el zapato»)."],

  // ── Reyes (17 dic – 6 ene) ──
  ["La foto de Nochebuena, revelada para Reyes", "2026-12", "Reyes (26–31 dic)",
    `${TOP} La idea más oportuna.\nEsfuerzo: bajo · Palanca: repetición, tráfico nuevo, reseñas.\n- Del 24 al 26 todo el mundo hace la foto de familia en la cena.\n- Del 26 al 31: «Esa foto que hiciste anoche, revelada en tela antes de Reyes.»\n- Email, anuncio y story.\n- El único momento del año con la foto perfecta recién hecha.`],
  ["La carta a los Reyes, revelada en tela", "2026-12", "Reyes",
    `${TOP}\nEsfuerzo: bajo · Palanca: tráfico nuevo.\n- La carta del niño (letra torcida, faltas, dibujos) con «Texto revelado» o «Revelado de texto en tablita».\n- Recuerdo para los padres o para los abuelos.\n- Variante adultos: «La carta que escribiste con 7 años», si la madre la guardó.`],
  ["Primeros Reyes del bebé", "2027-01", "Reyes",
    "Esfuerzo: bajo · Palanca: tráfico nuevo, pedido medio.\n- Versión Reyes de la Primera Navidad: el bebé con su primer roscón o junto a los zapatos.\n- Marco doble con «Mis primeros Reyes 2027»."],
  ["Tarjeta regalo para el zapato", "2027-01", "Reyes (1–5 ene)",
    `${TOP}\nEsfuerzo: medio · Palanca: conversión.\n- Del 1 al 5 de enero ya no llega nada físico.\n- PDF imprimible del tamaño de un zapato o con forma de corona.\n- Copy: «Los Reyes también van tarde. Pero esto cabe en el zapato.»`],
  ["El roscón de Amapola (reel)", "2027-01", "Reyes · Instagram",
    "Esfuerzo: bajo · Palanca: tráfico nuevo.\n- Reel: dentro del roscón, en lugar de la sorpresa, un mini revelado o una tarjeta regalo.\n- Contenido divertido, no un producto. Opcional: sortear un «roscón con sorpresa Amapola»."],
  ["Email «Los olvidados»", "2026-12", "Reyes (26–27 dic)",
    "Esfuerzo: bajo · Palanca: conversión.\n- «¿Te faltó alguien en Navidad? Todavía llegas para Reyes.»\n- A quien abrió los emails de Navidad y no compró."],
  ["Cambiar los mensajes según la fecha", "2026-12", "Reyes",
    "Esfuerzo: bajo · Palanca: conversión.\nBarra y hero en tres pasos:\n1. «Llega para Reyes»\n2. «Último día envío exprés»\n3. «Tarjeta regalo al instante»\nIgual que la franja de fechas de la página de Navidad, que se oculta sola."],

  // ── Después de Reyes (7–31 ene) ──
  ["Lo que no te trajeron los Reyes (autorregalo)", "2027-01", "Enero (7–20 ene)",
    `${TOP}\nEsfuerzo: bajo · Palanca: repetición.\n- Copy: «Los Reyes no lo trajeron. Te lo traes tú.»\n- Sin descuentos de rebajas.`],
  ["Usa tu tarjeta regalo (recordatorio)", "2027-01", "Enero",
    "Esfuerzo: bajo · Palanca: repetición.\n- Email a quien recibió una tarjeta regalo en Navidad o Reyes.\n- Una tarjeta canjeada suele acabar en un pedido mayor que su valor."],
  ["Tu 2026 en 9 fotos", "2026-12", "26 dic – 15 ene",
    `${TOP}\nEsfuerzo: bajo · Palanca: pedido medio, tráfico nuevo.\n- El resumen del año en un marco: 9 revelados en marco de madera A3+ o en marco de cristal.\n- Del 26 de diciembre al 15 de enero, cuando todo el mundo mira su carrete del año.\n- Variante «propósito 2027»: «Este año, saca tus fotos del móvil.» Reto de 12 meses con una foto al mes; abre la puerta a una suscripción.`],
  ["Reseñas de Navidad", "2027-01", "Enero (7–15 ene)",
    "Esfuerzo: bajo · Palanca: reseñas.\n- Pedir reseña con foto a todos los pedidos de diciembre.\n- Para Judge.me, el SEO y los anuncios de 2027.\n- Ver también las ideas de «Reseñas (Judge.me)»."],
  ["Empieza la temporada de bodas", "2027-01", "Enero",
    "Esfuerzo: medio · Palanca: tráfico nuevo.\n- Las parejas que se prometen en Navidad planifican en enero.\n- Activar lo aparcado: página de eventos y bodas, revelado en directo y packs.\n- Anuncio: «¿Os habéis prometido en Navidad?»"],
  ["Nueva colección de revelados", "2027-01", "7 de enero",
    "Esfuerzo: medio · Palanca: tráfico nuevo.\n- Ya prevista. Lanzarla con email y reel como «lo nuevo de 2027»."],
  ["Preparar San Valentín", "2027-01", "Desde el 20 de enero",
    "Esfuerzo: bajo.\n- Pestaña de pareja, la carta de amor revelada y la foto del primer viaje juntos."],
  ["Calendario para bordar 2027", null, "Pregunta abierta",
    "Pregunta abierta de la lluvia de ideas: ¿tiene sentido un calendario para bordar 2027?"],
  ["Ganchos y formatos para anuncios (Navidad–enero)", "2026-12", "Anuncios",
    "Ganchos:\n- «Quedan 5 días. Y está hecho a mano.» → cuenta atrás\n- «Tu abuela no ve tus stories.» → abuelos\n- «Su obra de arte, para siempre.» → dibujo del peque\n- «La foto que hiciste anoche, en tela antes de Reyes.» → Reyes, 26–31 dic\n- «Los Reyes también van tarde. Pero esto cabe en el zapato.» → tarjeta regalo\n- «Un mensaje en una botella. 7 €.» → amigo invisible\n- «No es una foto. Es esa foto.» → genérico y emocional\n- «Lo hacemos a mano. Todavía llegamos.» → últimos días\n\nFormatos que suelen funcionar: antes y después (la foto en el móvil y luego la pieza en las manos), desempaquetado, manos en el taller, la cara de quien lo recibe (vídeos de clientes, con permiso)."],

  // ── Reseñas (Judge.me) ──
  ["Judge.me: revisar cuándo se pide la reseña", null, "Reseñas (Judge.me)",
    "Revisar en Judge.me → Settings → Request scheduling.\n- Que la petición salga unos días después de la entrega, no al enviar: con 2–3 días de producción más el envío, si sale al preparar el pedido llega antes que el producto.\n- Activar los recordatorios automáticos (hasta 3; solo van a quien abrió la petición y no escribió).\n- Comprobar que se pide también por la tienda, no solo por producto."],
  ["Judge.me: email de petición con el tono de Amapola", null, "Reseñas (Judge.me)",
    "Reescribir el email y el formulario de la petición (hoy, probablemente, el texto por defecto).\n- Asunto con emoción, no «Deja tu reseña»: «¿Dónde lo has colgado?»\n- Pedir expresamente una foto de la pieza en casa: es lo que más vende en la ficha y en anuncios.\n- Firmado por alguien del taller, con una foto de las manos o la tela."],
  ["Recompensa por reseña (sin descuento)", null, "Reseñas (Judge.me)",
    `${NO_DTO}\nJudge.me puede generar un cupón por reseña (plan Awesome), con más premio si lleva foto o vídeo. Como no queremos descuentos, alternativas:\n- Regalo físico en el siguiente pedido (tablita, botellita) por reseña con foto.\n- Sorteo mensual (ver «La reseña del mes»).\nReglas: se premia dejar una reseña, nunca que sea positiva; avisar del incentivo; nada de reseñas sin compra real (en España, las reseñas falsas o compradas son práctica desleal). Ojo: Judge.me decide el premio con lo que hay 30 min después de enviarla; si la foto llega más tarde, no lo mejora.`],
  ["La reseña del mes (sorteo)", null, "Reseñas (Judge.me)",
    "Esfuerzo: bajo · Palanca: reseñas.\n- Cada mes, entre todas las reseñas con foto, se sortea un marco doble de madera.\n- Anunciarlo en el email de petición, en la tarjeta del paquete y en Instagram (con la foto ganadora, con permiso).\n- Es premio, no descuento: encaja con la regla de no bajar precios."],
  ["Tarjeta en el paquete con QR a la reseña", null, "Reseñas (Judge.me)",
    "Esfuerzo: bajo.\n- Tarjetita escrita o firmada a mano: «Cuéntanos dónde ha acabado tu foto» + QR al formulario de reseña.\n- Aprovecha el momento de abrir el paquete, que es cuando más emoción hay.\n- Se puede combinar con «La reseña del mes»."],
  ["Usar las reseñas con foto en la tienda y en anuncios", null, "Reseñas (Judge.me)",
    "- Destacar las reseñas con foto en la ficha de producto y un carrusel en la home.\n- Las mejores, como creatividades en Meta (con permiso del cliente).\n- Comprobar si las estrellas salen en Google Shopping y en los resultados de Google (integraciones de Judge.me)."],
  ["Responder a todas las reseñas", null, "Reseñas (Judge.me)",
    "- Contestar a cada reseña, también (y sobre todo) a las malas, con nombre y en el tono de Amapola.\n- Quien lee ve que hay personas detrás; quien escribió, suele volver a comprar."],
  ["Pedir reseña a pedidos antiguos", null, "Reseñas (Judge.me)",
    "- Comprobar si Judge.me permite enviar peticiones a pedidos pasados que nunca la recibieron (2025–2026).\n- Empezar por los clientes que han repetido: son los más contentos.\n- Una sola vez y bien escrito; sin insistir."],
];

if (!process.env.DATABASE_URL) {
  console.error("Falta DATABASE_URL. Ejecuta: node --env-file=.env.local scripts/ideas-navidad-2027.mjs");
  process.exit(1);
}
const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: local ? undefined : { rejectUnauthorized: false } });
await client.connect();
const q = async (sql, params) => (await client.query(sql, params)).rows;

try {
  await q("begin");
  const [marc] = await q(
    "select p.id from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = $1 and p.active", [MARC],
  );
  if (!marc) throw new Error(`No encuentro una cuenta activa de Marc (${MARC}).`);

  const clients = await q(
    `select c.id, c.name from clients c
      where c.name ilike '%amapola%' and c.archived_at is null
        and exists (select 1 from client_members m where m.client_id = c.id and m.user_id = $1)`,
    [marc.id],
  );
  if (clients.length !== 1) {
    console.log("Clientes activos con «amapola» en el nombre a los que tiene acceso Marc:", clients);
    throw new Error(clients.length ? "Hay más de uno; no sé cuál usar." : "No encuentro el cliente Amapola.");
  }
  const amapola = clients[0];
  console.log(`Cliente: «${amapola.name}» (${amapola.id})`);

  const existing = new Set((await q("select title from ideas where client_id = $1", [amapola.id])).map((r) => r.title));
  await q("select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)",
    [JSON.stringify({ sub: marc.id, role: "authenticated" })]);
  let created = 0;
  for (const [title, month, label, body] of IDEAS) {
    if (existing.has(title)) { console.log(`· ya está: ${title}`); continue; }
    await q("insert into ideas (client_id, title, body, target_month, target_label) values ($1, $2, $3, $4, $5)",
      [amapola.id, title, body, month ? `${month}-01` : null, label]);
    created++;
    console.log(`+ ${title}`);
  }
  console.log(`\n${created} ideas nuevas de ${IDEAS.length}.`);

  if (APPLY) { await q("commit"); console.log("Guardado."); }
  else { await q("rollback"); console.log("Simulación: no se ha guardado nada. Repite con --apply para escribirlo."); }
} catch (e) {
  await q("rollback").catch(() => {});
  console.error("\nError:", e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
