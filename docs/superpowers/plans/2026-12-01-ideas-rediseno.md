# Ideas · Rediseño · Plan

> Ejecución inline (superpowers:executing-plans). Spec: `docs/superpowers/specs/2026-12-01-ideas-rediseno-design.md`.

**Goal:** Lista de ideas compacta, agrupada por urgencia, con prioridad y esfuerzo como datos.

## Global Constraints
- Valores en BD en inglés (`high|medium|low`), etiquetas en español. Migración `20261201000030_ideas_priority.sql` + check.
- Cambiar prioridad no exige versión (como el estado).

## Review Focus
1. Idea pendiente de un mes pasado → grupo «Atrasadas» (no «Este mes»).
2. Diciembre → enero: «Próximo mes» cruza el año.
3. Filtro de tema con un tema que ya no existe → lista vacía, sin error.
4. Prioridad inválida por formulario → error legible.
5. Script de limpieza ejecutado dos veces → no cambia nada la segunda vez.

### Task 1: Datos y servicio
Files: migración + `supabase/migration-checks.json`; `lib/labels.ts` (`IDEA_PRIORITIES`, `IDEA_PRIORITY_LABEL`,
`IDEA_EFFORTS`, `IDEA_EFFORT_LABEL`); `lib/services/ideas.ts` (`Idea.priority/effort`, `IdeaInput.priority/effort`,
filtros `priority?`, `theme?`, `listThemes(q, clientId): Promise<string[]>`, `setIdeaPriority(q, id, p)`,
`groupIdeas(ideas, today): { key: "late"|"now"|"next"|"later"|"none"; ideas: Idea[] }[]` sin grupos vacíos, orden
alta→baja y luego mes y creación); `app/actions/ideas.ts` (`priority` con `oneOf`, `effort` opcional,
`setIdeaPriorityAction`); tests en `tests/ideas.test.ts` y `tests/ideas-access.test.ts` (checks de las columnas).
Commit «Ideas: prioridad, esfuerzo y grupos».

### Task 2: Pantallas
Files: `app/(app)/c/[client]/ideas/page.tsx`, `[id]/page.tsx`, `components/idea-fields.tsx` (campos nuevos, fila
compacta `IdeaRow`, botones con icono y `sr-only`). `npm run check`. Commit «Ideas: lista compacta por urgencia».

### Task 3: Limpieza de las ideas existentes
File: `scripts/ideas-limpieza.mjs` (simulación por defecto, `--apply`; idempotente). Probar la transformación con las
43 ideas del script anterior. PROJECT_STATUS. Commit «Ideas: script de limpieza».
