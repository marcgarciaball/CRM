# Ideas por cliente · Diseño corto

Fecha: 2026-12-01

## Para qué
Un sitio dentro de cada cliente donde apuntar ideas sueltas y lo que sale de un brainstorming, para que no se pierdan.
Cada idea es independiente y puede ser para un momento distinto (una fecha aproximada). Cuando se usa o se descarta, se
marca y deja de estorbar, pero sigue guardada.

## Objetivos
- Apuntar una idea en segundos: con el título basta.
- Ver de un vistazo qué ideas hay para los próximos meses.
- Marcar cada idea como usada o descartada sin borrarla.

## Fuera de alcance (por ahora)
- Ideas fuera de los clientes (de la agencia).
- Sesiones de brainstorming que agrupen ideas.
- Convertir una idea en campaña o entregable con un botón.
- Comentarios, adjuntos, avisos por email o que salgan en Calendario o Resumen.

## Lo que lo haría fracasar
- Que apuntar una idea cueste más que abrir una nota del móvil (formularios largos, campos obligatorios).
- Que las usadas y descartadas tapen las pendientes.

## Enfoques considerados
1. **Pestaña «Ideas» con tabla propia** (elegido por Marc): encaja con fecha y estado, y deja crecer.
2. Un tipo más de Recurso: un recurso exige URL y no tiene fecha ni estado; mezcla ideas con enlaces.
3. Dentro del Calendario: una fecha aproximada, o ninguna, no encaja en un calendario de días.

## Decidido por Marc
- Por cliente.
- Fecha aproximada.
- Estados: pendiente, usada, descartada.

## Diseño (decisiones de Claude, corregibles)
- **Tabla `ideas`**: `id`, `client_id` (fijo, trigger `keep_client_id` como el resto), `title` (obligatorio),
  `body` (texto libre, opcional), `target_month` (`date`, siempre día 1, opcional), `target_label` (texto corto
  opcional: «San Valentín», «verano»), `status` (`pendiente` | `usada` | `descartada`, por defecto `pendiente`),
  `created_by`/`created_at`/`updated_at` con los triggers existentes (`set_creator`, `touch_row`).
- **Permisos (RLS)**, como Recursos: ver = miembro del cliente; crear y editar = `can_write_client` (cliente
  archivado = solo lectura); borrar = la Propiedad. Lo normal es descartar, no borrar.
- **Migración** `20261201000020_ideas.sql` con su comprobación en `supabase/migration-checks.json`.
- **Página `/c/<cliente>/ideas`**, en la navegación tras Recursos (icono `Lightbulb`):
  - Formulario arriba «Nueva idea»: título, y desplegable con texto, mes/año y etiqueta.
  - Lista agrupada: pendientes con fecha (la más cercana primero), pendientes sin fecha, y al final usadas y
    descartadas (filtro de estado; por defecto solo pendientes). Búsqueda por título y texto.
  - Las pendientes con mes ya pasado salen marcadas «fecha pasada».
  - Cada idea: botones «Usada» / «Descartar» (y «Volver a pendiente» en las cerradas) y «Editar» en `/ideas/<id>`.
- **Móvil**: la barra inferior pasa de 7 a 8 columnas; comprobar que caben las etiquetas y, si no, acortarlas.
- **Ayuda** (`/ayuda`) y `PROJECT_STATUS.md`: una sección corta sobre Ideas.
- **Pruebas**: servicio y acciones (validación, orden, cambios de estado) con vitest como en el resto; `npm run check`.

## Para quien lo construya
Detalles visuales, textos exactos y la estructura de componentes, siguiendo Recursos como modelo.
