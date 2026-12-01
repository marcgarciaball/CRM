# Notas por cliente · Diseño corto

Fecha: 2026-12-01

## Para qué
Un sitio dentro de cada cliente donde apuntar las notas de las weeklies (y cualquier otra nota del equipo) en un
documento con formato, tipo Word, y repasarlas después para saber qué ideas y planes hay. Todo ordenado por fecha.

## Objetivos
- Abrir una nota y escribir al momento, con formato básico (títulos, negrita, cursiva, listas, casillas, enlaces).
- No perder nada: se guarda solo mientras se escribe.
- Ver las notas por fecha (la más reciente arriba) y encontrar algo dicho hace semanas con el buscador.

## Fuera de alcance (por ahora)
- Notas fuera de los clientes (de la agencia en general).
- Edición a la vez por varias personas al estilo Google Docs.
- Pasar una línea de la nota a Ideas o a Tareas con un botón.
- Imágenes o adjuntos dentro de la nota, comentarios, avisos por email.

## Lo que lo haría fracasar
- Perder lo escrito en plena reunión (cierre de pestaña, conexión, otra persona guardando encima).
- Que escribir sea más lento o raro que en un Word / Google Docs.

## Enfoques considerados
1. **Editor con librería (Tiptap)** — elegido por Marc. Experiencia tipo Word con barra de botones y atajos; añade una
   dependencia (solo se carga en la página de la nota). Se guarda en formato estructurado (JSON), no HTML suelto.
2. Texto con marcas (Markdown) y vista previa: más ligero, pero no es la experiencia Word que se pide.
3. Editor hecho a mano (`contentEditable`): descartado, frágil al pegar y en móvil.

## Decidido por Marc
- Pestaña **«Notas»** dentro de cada cliente (no «Reuniones», no general).
- Editor con formato (Tiptap).

## Diseño (decisiones de Claude, corregibles)
- **Tabla `notes`** (migración `20261201000040_notes.sql` + su comprobación en `supabase/migration-checks.json`):
  `id`, `client_id` (fijo, `keep_client_id`), `title` (1–200, por defecto «Weekly <fecha>» al crear),
  `note_date` (`date`, por defecto hoy, editable), `content` (`jsonb`, documento de Tiptap), `content_text`
  (texto plano derivado al guardar, para buscar y para el extracto de la lista; tope razonable de tamaño),
  `version`, `created_by`/`created_at`/`updated_at`/`updated_by`, con triggers como `ideas`.
- **Permisos (RLS)**, como Ideas: ver = miembro del cliente; crear y editar = `can_write_client` (archivado = solo
  lectura, el editor se muestra sin poder escribir); borrar = la Propiedad.
- **Lista `/c/<cliente>/notas`** (icono `NotebookPen`, tras Ideas): botón «Nueva nota» que crea la nota con la fecha
  de hoy y abre el editor directamente; filas con fecha, título, extracto de la primera línea, quién la editó y cuándo;
  orden por `note_date` descendente; búsqueda en título y texto.
- **Nota `/c/<cliente>/notas/<id>`** a página completa (no ventana: es para escribir largo): título y fecha editables
  arriba, barra de formato (Título 1/2, negrita, cursiva, lista, lista numerada, casillas, enlace, deshacer) y el texto.
- **Guardado automático**: a los ~1,5 s de dejar de escribir y al salir de la página, con el aviso global existente
  («⟳ Guardando…» / «✓ Guardado» / «✕ No se ha podido guardar») y reintento. Si la versión ha cambiado (otra persona
  guardó), no se pisa: aviso «Otra persona ha cambiado esta nota» con opción de recargar; lo escrito se queda en
  pantalla para copiarlo.
- **Seguridad**: el contenido se valida en el servidor (JSON con los tipos de bloque permitidos; enlaces solo
  `http(s)`/`mailto`) y se pinta siempre con Tiptap, nunca con HTML suelto.
- **Móvil**: la barra inferior pasa a 9 pestañas; comprobar que caben y, si no, acortar etiquetas o mover alguna a «Más».
- **Demo** (PGlite) con un par de notas de ejemplo; **Ayuda** y `PROJECT_STATUS.md` con una sección corta.
- **Pruebas** (vitest): validación del contenido, extracción de texto, acciones (crear, guardar, conflicto de versión,
  permisos); `npm run check`.

## Para quien lo construya
Textos exactos, aspecto de la barra de formato y estructura de componentes, siguiendo Ideas como modelo. Leer la guía
de Next 16 en `node_modules/next/dist/docs/` antes de tocar rutas o acciones.
