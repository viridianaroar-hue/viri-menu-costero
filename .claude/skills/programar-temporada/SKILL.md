---
name: programar-temporada
description: Crear o programar un menú de temporada (Navidad, Fin de año, Día de Muertos…) con fechas de inicio y fin, decoración y platillos propios, separado del menú habitual. Úsalo cuando la usuaria indique una temporada, sus fechas o sus platillos.
---

# Programar un menú de temporada

Modelo de datos (`src/lib/menu/schema.ts`): `seasons[]` con `name`, `theme` (navidad | fin_de_anio | dia_de_muertos | neutral),
`startsAt` / `endsAt` en **hora local del restaurante** (`AAAA-MM-DDTHH:MM`, zona `settings.timezone`, por defecto
America/Mexico_City) y `visible`. Las categorías con `seasonId` pertenecen a la temporada y **no** salen en el menú habitual.

## Pasos
1. Confirma con la usuaria: nombre, **fecha y hora de inicio y de fin** (no las inventes), tema y platillos con precio.
   - «Hasta el 6 de enero» = `endsAt` `…-01-07T00:00` (termina al iniciar el día 7).
2. Producción: lo más simple es que la usuaria (o tú, si te lo pide) lo haga en el panel:
   `/admin/temporadas` → fechas → Guardar; `/admin/categorias` → nueva categoría asignada a la temporada;
   `/admin/platillos/nuevo` → platillos en esa categoría.
   Si debes hacerlo tú directo en Supabase (`menu-3d-ar`, tabla `menu_store`, fila `default`), actualiza el JSONB
   con `execute_sql` sin tocar el resto del menú, y valida el resultado con una lectura.
3. Vista previa antes de la fecha: `/admin/temporadas/<id>/vista`.
4. Verifica: `npm run test:e2e -- -g temporada` en local y, en producción, que `/temporada/<slug>` muestre
   «Muy pronto» antes del inicio y los platillos durante la vigencia.
5. Para una temporada nueva, sigue `procesar-foto-platillo` con las fotos de sus platillos.

La activación es automática (≤ 60 s de desfase por caché) y el teléfono vuelve a comprobar con su reloj.
