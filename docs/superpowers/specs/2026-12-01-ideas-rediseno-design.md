# Ideas · Rediseño de la lista · Diseño corto (aprobado por Marc, 2026-12-01)

## Por qué
Con 43 ideas cargadas, la lista era inusable: el texto entero de cada idea, botones enormes, sin prioridad ni urgencia,
y prioridad/esfuerzo escritos como texto dentro de la descripción.

## Enfoques
1. **Lista compacta agrupada por urgencia del mes** (elegido): una línea por idea, grupos Atrasadas / Este mes /
   Próximo mes / Más adelante / Sin fecha; prioridad alta primero dentro de cada grupo.
2. Agrupar por tema (Navidad, Reyes…): ofrecido como alternativa; Marc eligió por mes. El tema queda como filtro.
3. Tabla ordenable (como Campañas de Meta): más densa pero peor en móvil y no responde a «qué toca ahora».

## Diseño
- **Datos**: columnas nuevas `priority` (`high|medium|low`, por defecto `medium`) y `effort` (`low|medium|high` o null).
  `target_label` pasa a mostrarse como **Tema** (corto y filtrable: Navidad, Puente, Reyes, Enero, Reseñas…).
- **Lista**: una fila por idea: punto de prioridad (clic = cambiarla: alta → media → baja → alta), título, tema,
  esfuerzo (🟢 bajo · 🟡 medio · 🔴 alto) y botones pequeños ✓ Usada / ✕ Descartar (↺ en las cerradas), con nombre
  accesible que incluye la idea. Al pinchar la fila se despliega el texto, autor y «Editar».
- **Grupos** por mes respecto a hoy (Madrid), con contador. En «Atrasadas» y «Más adelante» la fila muestra el mes.
- **Filtros**: estado (por defecto pendientes), prioridad, tema; búsqueda.
- **Nueva idea**: botón que despliega el formulario (título; prioridad, esfuerzo, tema, mes y texto).
- **Editar**: los mismos campos; el tema sugiere los ya usados.
- **Limpieza** de las ideas existentes (script, con simulación): las «⭐ Entre las 10 prioritarias» → prioridad alta;
  «Esfuerzo: …» → campo esfuerzo; se quitan esas líneas del texto (se conserva la palanca y notas); el tema se acorta y
  el momento fino («12–16 dic», «regalo de profes») pasa a la primera línea del texto.
- Migración nueva (Marc la aplica a mano antes del push).

## Fuera de alcance
Arrastrar para ordenar, vista por tema, palancas como etiquetas.
