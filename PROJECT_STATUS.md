# Estado del proyecto · Workspace

Actualizado: 2026-12-01

(Antes «Amapola Workspace». Las notas de historial de más abajo conservan los nombres de su momento.)

## Notas (2026-12-01)
- Marc: un sitio para las notas de las weeklies de cada cliente, tipo Word, ordenadas por fecha. Pestaña **Notas** en
  cada cliente (`/c/<cliente>/notas`, tras Ideas): lista por fecha (la más reciente arriba) con extracto, quién y cuándo,
  y buscador en título y texto; «Nueva nota» crea «Weekly <día de mes>» con la fecha de hoy y abre el editor.
- Editor **Tiptap 3** (`components/note-editor.tsx`): títulos, negrita, cursiva, enlaces, listas, casillas,
  deshacer. Guardado automático a 1,5 s de dejar de escribir, al cambiar de pestaña y al salir; aviso local
  («Sin guardar / Guardando… / ✓ Guardado hh:mm»), reintento si falla, aviso del navegador al cerrar con cambios. Si otra
  persona guardó antes (versión), deja de guardar y lo avisa sin pisar nada.
- El JSON se limpia en el servidor (`lib/note-doc.ts`: solo los bloques y marcas del editor, enlaces http/https/mailto)
  y nunca se pinta como HTML. `content_text` guarda el texto plano para buscar. Permisos como Ideas.
- El guardado automático no refresca toda la app (`run(..., { revalidate: false })`): solo la lista y la propia nota,
  para que «Atrás» enseñe lo guardado. El editor no se reinicia al refrescarse (`key` = id de la nota).
- NO verificado en navegador (sandbox): escribir, barra de formato, casillas, guardado al salir, aviso al cerrar,
  móvil con 9 pestañas. Por HTTP (demo): lista 200, nota inexistente → «no existe», sin sesión → login.
- **Pendiente en producción**: aplicar `20261201000040_notes.sql` antes de subir.
- Diseño: `docs/superpowers/specs/2026-12-01-notas-design.md`; plan: `docs/superpowers/plans/2026-12-01-notas.md`.
- Migración `20261201000040_notes.sql`.

## Aviso de «Guardando…» en toda la app (2026-12-01)
- Marc: que en TODO se vea que se está guardando y no se pulse varias veces. Ahora:
  - Botón pulsado: ruedita en su sitio (mismo tamaño) y desactivado; formularios: «⟳ Guardando…» y no se reenvían con
    Intro mientras guardan.
  - Global (`components/saving.tsx`, `SavingIndicator` en el marco de la app y en la página pública de revisión):
    barra de carga arriba, aviso «⟳ Guardando…» abajo al instante, cursor de espera en toda la página y, al terminar,
    «✓ Guardado» (1,5 s) o «✕ No se ha podido guardar» (4 s; el detalle sale junto a lo pulsado).
  - Lo usan ActionForm, ActionButton, ActionSelect, añadir enlace, edición rápida/arrastrar, ordenar tareas, revisión y
    enlaces de revisión (`useSavingSignal(pending, error)`); cerrar sesión, entrar (demo y Google) usan `SubmitButton`.
  - Navegación: el icono del menú pasa a ruedita mientras abre la página (`useLinkStatus`); filtros con ruedita.
- Verificado: `npm run check` (345 pruebas, build). NO verificado en navegador (sandbox).

## Ideas: rediseño de la lista (2026-12-01)
- Marc: con 43 ideas la lista era inusable (todo el texto, botones grandes, sin prioridad ni urgencia). Ahora es una
  **tabla ordenable por columnas** (Prioridad, Idea, Tema, Para cuándo, Esfuerzo y Estado si hay cerradas; por defecto
  por fecha, lo más urgente arriba, prioridad alta antes dentro del mes; atrasadas en rojo). Pinchar una idea la abre en
  una **ventana** (texto, prioridad con un clic, ✓/✕, «Editar» plegado, eliminar para la Propiedad); «Nueva idea»
  también es ventana. La página `/ideas/<id>` sigue para enlaces directos. Filtros de estado, prioridad y tema. Ideas va
  encima de Recursos. Diseño: `docs/superpowers/specs/2026-12-01-ideas-rediseno-design.md` (después Marc pidió ventana
  y columnas en vez de grupos por mes).
- Migración `20261201000030_ideas_priority.sql` (columnas `priority` y `effort`) — **aplicada**.
- `scripts/ideas-limpieza.mjs` — **ejecutado** en producción (42 de 43 ideas: 10 a prioridad alta, esfuerzo a su campo,
  tema corto).
- Editar no toca la prioridad (se cambia aparte con un clic), para no pisarla con un formulario abierto antes.
- Verificado: `npm run check`; demo por HTTP. NO verificado en navegador (sandbox): ventana, orden de columnas, móvil.

## Ideas (2026-12-01)
- Pestaña **Ideas** en cada cliente (`/c/<cliente>/ideas`, tras Recursos): ideas sueltas o de un brainstorming con
  «para cuándo» aproximado (mes opcional + momento libre, p. ej. «San Valentín») y estado Pendiente / Usada / Descartada.
  Por defecto solo pendientes, la fecha más cercana primero y sin fecha al final; las pendientes de un mes ya pasado salen
  como «Fecha pasada». Búsqueda en título y texto. Permisos como Recursos (borrar, solo la Propiedad; cliente archivado,
  solo lectura). Diseño: `docs/superpowers/specs/2026-12-01-ideas-design.md`; plan: `docs/superpowers/plans/2026-12-01-ideas.md`.
- Migración `20261201000020_ideas.sql` (tabla `ideas`, RLS, triggers de autoría, versión y cliente fijo).
- Verificado: `npm run check` (339 pruebas, build); demo con `next start` y acciones por HTTP: crear (mes mal formado y
  título vacío dan su error), orden y «Fecha pasada», marcar usada y filtros, búsqueda, edición con conflicto de versión,
  borrar (miembro rechazado, Propiedad sí), id inexistente → 404. NO verificado en navegador (el sandbox no deja abrir
  Chromium): el desplegable «Más detalles», el campo de mes y la barra inferior del móvil con 8 pestañas.
- **Pendiente en producción**: aplicar `20261201000020_ideas.sql`.

## Revisión del cliente y avisos por email (2026-12-01)
Decisiones de Marc: el cliente **también valida** desde el enlace; emails con **Resend**; Maite (dueña de Amapola)
sigue como Miembro y valida con un enlace de revisión, sin usar la plataforma.
- **Enlace de revisión** (`20261201000010_review_links.sql`): la Propiedad lo crea en Ajustes para una persona; se
  guarda solo su hash (se ve una vez), caduca a los 30 días y se revoca. `/revision/<enlace>` (pública, sin sesión, rol
  `anon`, `referrer: no-referrer`) muestra las piezas en revisión, con cambios pedidos y validadas sin publicar, con su
  creatividad (`/revision/<enlace>/media/<id>`) y comentarios. Quien revisa valida, pide cambios (con comentario) o
  comenta; firma con el nombre del enlace (editable, se recuerda en su navegador). Todo pasa por funciones `review_*`
  que comprueban el enlace; la validación sin sesión solo la admite el trigger cuando la marca `review_decide` en su
  transacción. No valida una revisión que no ha visto (`p_revision`). En la app sale como «Maite (cliente)» en
  historial, comentarios, «Validado por» y Novedades.
- **Emails** (`20261201000011_email_notices.sql`, `lib/email/`): al terminar cada acción (`after()`), cada persona recibe
  en un solo email lo nuevo de sus Novedades (no lo propio ni lo ya visto); `notices_emailed_at` evita repetir y un
  fallo se reintenta. Resumen de lunes a viernes (`vercel.json` → `/api/cron/avisos`, con `CRON_SECRET`): atrasado,
  hoy y mañana y, para la Propiedad, lo que espera revisión. Preferencias en Perfil. Sin `RESEND_API_KEY` y
  `EMAIL_FROM` no se envía nada.
- Verificado: `npm run check` (324 pruebas, build); demo por HTTP con un enlace preparado en la base: página pública 200
  con piezas y botones, enlace falso «ya no es válido», archivo ajeno 404, Ajustes con la sección de enlaces, Perfil con
  las preferencias, cron sin secreto 401. NO verificado: en navegador (formularios, copiar el enlace), contra Resend real
  (dominio, entrega) ni el cron en Vercel.
- **Pendiente en producción**: aplicar las 2 migraciones nuevas; en Resend verificar el dominio y crear la clave; en
  Vercel definir `RESEND_API_KEY`, `EMAIL_FROM` y `CRON_SECRET`, y volver a desplegar.

## Repaso de pendientes (2026-12-01)
- **Seguridad**: las tablas de Resultados y Rentabilidad no impedían cambiar `client_id`; alguien en dos clientes
  podía mover un producto o una cifra de uno a otro. Migración `20261201000001_client_id_fixed.sql` (trigger
  `keep_client_id`, como ya tenían campañas, entregables y tareas).
- **Tareas**: poner «En curso» una tarea sin responsable la asigna a quien lo hace (`20261201000002_task_claim.sql`).
  «Bloqueada» no exige motivo: la ayuda pide dejarlo en un comentario.
- **Migraciones**: `supabase/migration-checks.json` tiene una comprobación por migración (un test exige que estén
  todas). La usan `scripts/aplicar-migraciones.mjs` (ahora en git; sirve para cualquier migración y para una base
  nueva) y la pantalla de error, que dice qué migraciones faltan en vez de «problema de conexión».
- **Ayuda** en `/ayuda` (menú de usuario, pie de la barra lateral y «¿Qué significa cada estado?» en Trabajo): cómo
  usar la plataforma, cada pestaña, estados de tarea y de entregable, y cómo cargar cifras.
- **Importar CSV**: números con coma decimal y con miles («1.234,5», «1,234.5»); CSV guardados en Windows
  (Windows-1252); aviso claro si es un Excel renombrado; columnas repetidas rechazadas; aviso de tamaño antes de
  enviar (antes, más de 1 MB daba el error genérico de Next). En formularios, «1,234.5» ya no se lee mal.
- **Rentabilidad**: aviso de costes fijos sin importe (no cuentan en el total); los meses con solo comentario se
  pueden borrar; un producto sin ventas con buen margen sale como «Poco volumen».
- Borrado `e2e/zz-debug.spec.ts` (temporal, con rutas antiguas).
- Verificado: `npm run check` (307 pruebas, build), los 6 CSV reales de `strategy/` se leen igual que antes (19 meses,
  140 filas de Meta, 44 productos, 18 costes fijos, 18 meses de gastos, 1.028 ventas), y la demo por HTTP: `/ayuda` 200
  (sin sesión → `/login`), todas las pestañas 200 como Propiedad y como miembro, Rentabilidad con etiquetas, cliente
  ajeno 404. NO verificado en navegador (pantalla de error con migraciones que faltan, aviso de tamaño del archivo).
- **Pendiente en producción**: aplicar las dos migraciones nuevas con
  `node --env-file=.env.local scripts/aplicar-migraciones.mjs --apply`.

## Rentabilidad (2026-11-24)
- Pestaña **Rentabilidad** en cada cliente (`/c/<cliente>/rentabilidad`), después de Resultados: ventas frente a gastos
  (con IVA) por mes con comentario, costes fijos al mes, punto de equilibrio (costes fijos + gasto medio de Meta ÷ % de
  contribución real), coste por minuto, «Qué potenciar» (margen de contribución y completo por unidad, aportación real con
  lo cobrado, etiquetas Potenciar / Revisar precio / Poco volumen / Incompleto, productos de Shopify sin escandallo) y el
  escandallo editable (supuestos, costes fijos, productos) y los gastos mensuales. Diseño:
  `docs/superpowers/specs/2026-11-23-rentabilidad-design.md`; plan: `docs/superpowers/plans/2026-11-24-rentabilidad.md`.
- Datos: migración `20261124000010_profit.sql`. Las líneas de costes fijos (salarios) solo las ve y edita la Propiedad;
  el resto ve totales (`fixed_cost_totals`). Gastos mensuales: los ve el equipo, los edita la Propiedad. Productos y
  supuestos: los edita el equipo; borrar y sustituir por CSV, la Propiedad («SUSTITUIR»).
- «Importar CSV» admite el export de Shopify de ventas por producto y variante (dos meses por fila), el escandallo,
  los costes fijos y los gastos mensuales. Los márgenes usan siempre el escandallo actual.
- Faltan en los datos de Amapola el coste de envío y las comisiones: los márgenes salen marcados «sin envío» / «sin
  comisiones» hasta que se rellenen en Supuestos.
- Verificado: `npm run check` (266 pruebas, build) y la demo por HTTP (Propiedad de la tienda 200 con salarios,
  etiquetas y «Sin escandallo»; miembro 200 sin líneas de salario y sin edición de gastos; cliente vacío; ajeno 404;
  `?periodo=12m&orden=margen` 200). NO verificado en navegador (formularios, ventana de importar, móvil con 7 pestañas)
  ni contra Supabase real.

## Panel de resultados (2026-11-22)
- Pestaña **Resultados** en cada cliente (`/c/<cliente>/resultados`): ventas, pedidos, pedido medio, descuentos,
  inversión en Meta (y % sobre ventas), conversión, clientes nuevos y que repiten; gráficas por mes (ventas frente al
  mismo mes del año anterior, inversión en Meta, origen de las ventas, clientes), campañas del CRM como franjas por
  fechas, tabla de campañas de Meta, tabla mes a mes y «Datos que faltan». Diseño:
  `docs/superpowers/specs/2026-11-22-panel-resultados-design.md`; plan: `docs/superpowers/plans/2026-11-22-panel-resultados.md`.
- Datos en `client_metrics_monthly` y `client_meta_ads` (migraciones `20261122000010_results.sql` y `…11_results_meta_import.sql`), cargados con
  «Importar CSV»: el histórico mensual (formato de `strategy/historico-mensual-2025-2026.csv`, columna opcional
  `datos_hasta` para meses a medias) y el informe de Meta por campaña, anuncio y mes. Las columnas `meta_*` del
  mensual se ignoran: Meta sale solo de su informe. Lo ve todo el equipo del cliente; importa cualquiera; borra todo
  solo la Propiedad.
- Comparación con el año anterior solo sobre los meses con dato completo en los dos años, indicando el tramo.
- Las cifras reales (`strategy/`, ignorada por git) **no se han importado**: hay que subirlas desde la pestaña.
  La demo tiene cifras inventadas en «Tienda Demo»; «Estudio Demo» muestra el estado vacío.
- Verificado: `npm run check` (200 pruebas, build), lectura correcta de los dos archivos reales de `strategy/` (19 meses;
  140 filas de Meta, 5.532,07 €) sin guardarlos, y la demo por HTTP (Propiedad 200 con cifras, huecos, campañas y
  «Borrar»; miembro sin «Borrar»; cliente vacío con estado vacío; persona ajena 404; `?periodo=12m` y periodo no válido 200).
  NO verificado: nada en navegador (aspecto de las gráficas, ventana de importar, subida real de archivo, móvil con 6
  pestañas) ni contra Supabase real.

## Resumen (multi-cliente, Google y rediseño, tareas 1–10 terminadas)
- **Clientes y acceso**: todo el trabajo pertenece a un cliente; cada persona solo ve los clientes en los que está.
  Dos roles por cliente, Propiedad y Miembro; la última Propiedad no se puede quitar. Quien crea un cliente es su
  Propiedad; la Propiedad añade personas por email (máximo 20 emails distintos por persona en 24 horas). La
  administración de plataforma (`/admin/usuarios`) no da acceso a ningún cliente. Lo hace cumplir la base de datos.
- **Entrada**: email y contraseña o Google, solo por invitación. La primera cuenta se crea con `bootstrap_admin` y
  después se crea el primer cliente desde la aplicación (README).
- **Aspecto**: negro, blanco y naranja en todas las pantallas (ver «Decisiones»).
- **Nombres neutros**: `package.json` «workspace»; variables `WORKSPACE_DEMO` y `WORKSPACE_DEMO_DIR` (antes
  `AMAPOLA_DEMO` y `AMAPOLA_DEMO_DIR`); cookie de la demo `workspace_demo_user` (antes `amapola_demo_user`).
  **Hay que renombrar a mano** las variables antiguas en `.env.local` o en cualquier script propio (el entorno de
  trabajo no permite leer ni escribir `.env*`, así que no se ha comprobado si las tiene). «Amapola» solo queda en la
  migración que traslada los datos existentes (nombre del cliente), en los comentarios de cabecera de las migraciones
  ya escritas, en `Prompt para Amapola Workspace.md` y en las notas de historial de este archivo.
- **Demo persistente**: una carpeta `WORKSPACE_DEMO_DIR` ya creada no recibe migraciones nuevas. Bórrala (y su
  carpeta `<dir>-uploads`) para que se cree de nuevo con el esquema actual.

## Decisiones
- Next.js 16 (App Router, sin Cache Components) + Tailwind 4 + npm. Componentes propios pequeños en `components/`
  (no se instaló la CLI de shadcn).
- Supabase solo para Postgres y Auth. Los datos se leen/escriben desde el servidor por conexión Postgres
  (`DATABASE_URL`), cada petición en una transacción con rol `authenticated` + `auth.uid()`: RLS aplica siempre.
- Reglas editoriales en triggers de Postgres (`supabase/migrations/…_logic.sql`). La interfaz solo las refleja.
- Una tarea con entregable no guarda campaña propia: la hereda del entregable (restricción `tasks_single_parent`).
- Solo el copy y los materiales marcados «requiere aprobación» invalidan la aprobación. El brief, las fechas, los
  comentarios y las referencias no.
- Concurrencia optimista con columna `version`; el formulario avisa y permite sobrescribir.
- Demo y tests usan PGlite con las migraciones reales + `lib/db/shim.sql` (sustituto mínimo del esquema `auth`).
- Diseño en todas las pantallas (tarea 10): mismas reglas que la tarea 9. Listas y tablas separadas por reglas de
  1px (sin tarjetas en caja; quedan como paneles únicos la ficha «siguiente paso», la diapositiva y las tarjetas del
  kanban); fechas, recuentos e insignias en Plex Mono; el naranja solo como relleno con texto negro o como marca, nunca
  como color de texto sobre blanco; avisos con fondo naranja y texto negro; sin sombras, desenfoques, degradados ni
  píldoras; `hover:bg-subtle` en lugar del antiguo `hover:bg-bg`. Casillas y radios nativos en tinta (`accent-color`).
  El punto de «sin leer» de Novedades sigue redondo (`rounded-[50%]`, porque el tema anula los radios); el «hoy» del
  calendario pasa de círculo negro a cuadrado naranja y el avatar sigue cuadrado (decisión de la tarea 9). La
  diapositiva conserva sus dos paneles (izquierda información, derecha panel `subtle`).
- Diseño (multi-cliente, tarea 9): negro, blanco y naranja (#0a0a0a / #fff / #ff5a00), Archivo + IBM Plex Mono
  (`@fontsource`), esquinas cuadradas, reglas negras en lugar de sombras. Tokens y clases comunes en
  `app/globals.css`; nombre del producto en `lib/brand.ts` (`APP_NAME`, provisional «Workspace»). Hechos: tokens,
  login, marco (barra lateral, cabecera, selector de cliente, navegación) y `components/ui.tsx`. El resto de
  pantallas se pasa al estilo nuevo en la tarea 10. Verificado: `npm run check` (141 pruebas), contraste AA con un
  script, y la demo por HTTP (HTML y CSS servidos con los tokens y fuentes nuevos). NO verificado: nada en navegador
  (aspecto, foco, móvil); el aprobado visual de Marc quedó cancelado por él.

## Estado
- Etapas A–D implementadas. Rediseño de usabilidad (2026-11-11) a petición del equipo:
  - Aspecto más ligero (texto en Roboto, esquinas suaves, barra lateral clara).
  - «Crear» en ventana emergente desde cualquier página (tarea, entregable, enlace).
  - Edición en la propia lista: estado, persona y fecha de tareas; responsable y fecha de entregables.
  - Arrastrar y soltar en kanban (estado) y calendario mensual (fecha). Los selectores siguen como alternativa
    accesible y para móvil (el arrastre nativo no funciona en pantallas táctiles).
  - Novedades (campana) calculadas del historial + `profiles.notifications_seen_at` (migración 4). Búsqueda global.
  - Fichas más cortas: un único «siguiente paso» en entregables; edición, historial y opciones plegados.
- Verificado: lint, typecheck, `npm test` (27 pruebas entonces; 93 ahora), build de producción, y carga de todas las pantallas en la
  demo con datos sembrados (peticiones HTTP como miembro y como administradora).
- NO verificado: `e2e/workflow.spec.ts` está escrito y adaptado al rediseño pero no se ha ejecutado nunca (el
  entorno no permite lanzar un navegador). Por tanto no se ha probado en navegador ningún clic, formulario, ventana
  emergente ni arrastre. Tampoco nada contra un proyecto real de Supabase: login, invitaciones, driver `pg`.
- Rutas por cliente (multi-cliente, tarea 5): las pantallas viven en `/c/<cliente>/…`; `/` lleva al único cliente o
  lista los clientes; cualquier ruta antigua (`/trabajo`…) redirige a `/`. Verificado con la demo (curl): `/trabajo`
  → 307, `/c/abc/trabajo` y `/c/<uuid ajeno>/trabajo` → 404, resto de pantallas → 200. NO verificado en navegador:
  los casos nuevos del e2e y las rutas actualizadas del spec no se han ejecutado; tampoco la vista de solo lectura de
  un cliente archivado (no hay cliente archivado en la demo).
- Gestión de clientes (multi-cliente, tarea 6): selector de cliente (barra lateral y cabecera móvil), inicio con
  todos los clientes (lo que te necesita + un bloque por cliente; con uno solo, directo a él; sin ninguno, «Crea tu
  primer cliente»), `/clientes` (crear, archivados, restaurar) y `/c/<cliente>/ajustes` (datos, personas, añadir por
  email o invitar, reenviar invitación, quitar, salir, archivar). «Crear» fuera de un cliente pregunta el cliente y
  abre la ventana con `?crear=1`. La invitación de `admin/usuarios` se ha quitado (se invita desde los ajustes del
  cliente). La demo tiene dos clientes: «Estudio Demo» y «Tienda Demo» (Elisa en los dos; Sara solo en el estudio).
  Verificado: `npm run check` (111 pruebas, incl. las acciones de clientes en modo demo) y la demo por HTTP (Sara →
  404 en la tienda, Elisa → 200; ajustes de propiedad y de miembro). NO verificado: los casos nuevos del e2e (sin
  navegador) ni, contra Supabase real, el envío de invitaciones (`inviteUserByEmail`) y reenvíos
  (`resetPasswordForEmail`). Invitar a un email que ya tiene cuenta de Auth sin perfil depende de que Supabase acepte
  la invitación; si la rechaza, se muestra su mensaje.
- Administración de plataforma y Google (multi-cliente, tareas 7 y 8): `/admin/usuarios` solo lista perfiles (nombre,
  rol de plataforma, acceso), sin datos de clientes; si se intenta quitar el acceso a la única propiedad de un cliente,
  se muestra el mensaje de la base de datos con los clientes. «Entrar con Google» en `/login` (no en la demo):
  `signInWithGoogleAction` y `/auth/confirm` (rama `code`: sin perfil activo → se cierra la sesión y `/sin-acceso`; `next`
  siempre por `safeNext`). Verificado: `npm run check` (136 pruebas, incl. la ruta `/auth/confirm` con Supabase Auth
  simulado y la acción), y un build sin demo con valores falsos de Supabase por curl: `/login?error=google` muestra el
  aviso y el botón, `/login` sin error no muestra el aviso, `/auth/confirm` sin parámetros o con `error` → 307 a
  `/login?error=google`. NO verificado: nada contra Google ni Supabase reales (consentimiento, intercambio del código,
  enlace de identidad con una cuenta invitada sin confirmar: alternativa en el README), ni en navegador; los dos casos
  nuevos del e2e (el segundo necesita `E2E_NON_DEMO=1` contra un servidor sin demo) no se han ejecutado.

## Diapositiva de contenido (2026-11-11)
Sustituye al PPTX de calendario y piezas. Se construyó cuando el trabajo multicliente iba por la tarea 3; las tareas
4–10 lo llevaron después a las rutas por cliente y al estilo nuevo.
- Migración `20261111000004_content_slides.sql`: campos `formats`, `creative_format` (estático / dinámico /
  carrusel), `inspo`, `copy_in`; tabla `deliverable_assets` (archivos de la creatividad final, ordenados, con RLS
  por cliente); estados nuevos `waiting_client`, `waiting_marketing`, `on_hold`, `discarded`; canales `linkedin` y
  `linkedin_ad`. «Aprobado» se muestra ahora como «Validado».
- Ficha del entregable = diapositiva: izquierda, información y copy out; derecha (gris), propuesta creativa y, cuando
  se sube, la creatividad final (imagen, vídeo reproducible o carrusel ordenable). Calendario → vista «Diapositivas»:
  todas las piezas del mes, una tras otra, en solo lectura.
- Decisiones: el copy in y subir o quitar archivos finales cuentan como cambio de contenido (nueva revisión; lo
  validado vuelve a revisión). Reordenar un carrusel, la inspo y los formatos no. Aparcar (espera / pausa) no es un
  atajo: solo se vuelve a «validado» si la revisión actual sigue validada. Lo descartado no cuenta como atrasado ni
  en el progreso de la campaña.
- Archivos: bucket privado `creatives` de Supabase Storage. El navegador sube directamente con una dirección firmada
  (`app/actions/assets.ts` → `lib/storage.ts`) y lee siempre a través de `/media/<id>`, que comprueba el acceso en
  la base de datos y redirige a un enlace firmado de 10 minutos. Límites: 20 archivos por pieza; imágenes 20 MB,
  vídeo 200 MB (el plan gratuito de Supabase limita a 50 MB por archivo). En la demo, disco local.
- Verificado entonces: `npm run check` (lint, tipos, 93 pruebas, build). En la demo, por HTTP: todas las pantallas, subida de
  tres imágenes a un carrusel (preparar → enviar → confirmar), lectura idéntica al original, rangos (206), y los
  rechazos (SVG, confirmar sin subir, reenviar a la misma ruta, sin sesión, ruta con `..`, persona sin acceso).
- NO verificado: nada en un navegador (visor, reproducción de vídeo, botones de orden y de quitar, barra de progreso)
  y nada contra Supabase Storage real (subida firmada con PUT, enlace firmado, creación del bucket).
- Pendiente conocido: una subida que no llega a confirmarse deja un fichero huérfano en el almacén (no hay
  limpieza). `all-migrations.sql` no incluye la migración nueva. Una demo con `WORKSPACE_DEMO_DIR` (antes `AMAPOLA_DEMO_DIR`) ya
  creada no recibe migraciones nuevas: hay que borrar la carpeta.

## Verificado (tarea 10, 2026-11-12)
- `npm run check`: lint y typecheck sin salida; `Test Files 12 passed (12)`, `Tests 141 passed (141)`; build
  `✓ Compiled successfully` y `✓ Generating static pages (12/12)`.
- Búsquedas sin resultados: estilo antiguo en `app` y `components` (`rounded-(xl|lg|full|pill)`, `shadow-`,
  `backdrop-blur`, colores y fuente antiguos, `bg-bg`) y «amapola» en el código, los tests, e2e y la configuración.
- Demo por HTTP con `WORKSPACE_DEMO=1` y la cookie `workspace_demo_user`, como Propiedad (Maite) y como Miembro
  (Sara): todas las pantallas de `app/(app)` → 200 (la administración → 200 para Maite y 307 a `/` para Sara); un
  cliente ajeno como Sara → 404; direcciones antiguas → 307 a `/`; sin cookie o con la cookie antigua → `/login`. La
  tabla completa está en el informe de la tarea 10.

## NO verificado / límites conocidos
1. **Nada en un navegador.** Playwright no se ha ejecutado nunca en este entorno (no puede lanzar un navegador): ni
   clics, ni formularios, ni la ventana «Crear», ni el arrastre, ni el aspecto, el foco o el móvil. Para hacerlo:
   `PW_CHANNEL=chrome npm run test:e2e`.
2. **Nada contra un proyecto real de Supabase**: las migraciones en Postgres real; el bloqueo de filas bajo
   concurrencia (la regla de la última Propiedad y el límite de invitaciones dependen de bloqueos de fila que la base de
   pruebas, de una sola conexión, no puede ejercitar); los emails de invitación y de recuperación; la entrada con Google;
   el enlace de la identidad de Google con una cuenta invitada que aún no ha confirmado su email; Supabase Storage.
3. Una persona con cuenta de Auth confirmada pero sin perfil no se puede añadir desde la aplicación (Supabase responde
   `email_exists`). El arreglo sería una función de búsqueda en la base de datos; no está hecho.
4. Detrás de un proxy inverso propio, la vuelta de Google puede redirigir al host interno, porque `/auth/confirm` crea
   las redirecciones a partir de la URL de la petición y no de `NEXT_PUBLIC_SITE_URL` (en Vercel no pasa).
5. Un trigger distingue «pertenece a otro cliente» de «no existe» al recibir un id, lo que revela que ese id existe.
6. Añadir personas por email le dice a la Propiedad si un email ya tiene cuenta; está limitado a 20 emails distintos
   por persona en 24 horas.
7. Los avisos de clientes archivados siguen contando en el número de no leídos; la búsqueda devuelve como mucho 15
   resultados por tipo entre todos los clientes.
8. Dos carreras estrechas: desactivar a la última Propiedad mientras otro cambio de Propiedad está sin confirmar, y
   restaurar un cliente mientras se desactiva a su única Propiedad.
9. La categoría sugerida de un enlace ya no reconoce `byamapolalab.com` como «Tienda» (se quitó al hacer neutros los
   nombres): esos enlaces se sugieren como «Otro» y se cambian a mano. Shopify sigue reconociéndose.

## Bloqueos / pendiente externo
- Crear el proyecto de Supabase, aplicar migraciones, variables de entorno, primeras administradoras (README).
- No se pudo crear `.env.example` (permisos del entorno): la plantilla está en `env.example`. Renombrar si se quiere.
- Sin despliegue. El código está en `main` (2026-11-13).
- La revisión final de todo el proyecto (multi-cliente + diapositivas juntos) no se ha hecho: se canceló a medias.

## Siguiente paso
1. `PW_CHANNEL=chrome npm run test:e2e` y corregir lo que falle.
2. Renombrar `AMAPOLA_DEMO*` a `WORKSPACE_DEMO*` en `.env.local` si aparecen, y borrar la carpeta de demo persistente
   si existe.
3. Conectar Supabase de pruebas y repasar a mano: migraciones, entrar con email y con Google, añadir por email,
   invitación, reenvío y recuperación de contraseña, enlace de identidad de una invitada sin confirmar, subida de
   archivos.
4. Elegir el nombre definitivo del producto (`APP_NAME` en `lib/brand.ts`).
