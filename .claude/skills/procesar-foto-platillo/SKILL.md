---
name: procesar-foto-platillo
description: Procedimiento estándar cuando la usuaria envía una foto o imagen de un platillo del menú. Mejora la foto (sin IA generativa), genera el modelo 3D aproximado a escala real y el video giratorio, actualiza los datos (seed y Supabase) y publica. Úsalo cada vez que llegue una foto de un platillo.
---

# Procesar la foto de un platillo

Regla de la dueña: **cada foto que llegue se mejora y se convierte en 3D**, con resultado antojable y realista,
pero **sin presentar una interpretación como si fuera el platillo real**.

## 1. Identificar el platillo
- Lee `docs/PLATILLOS-3D.md` (o `npm run platillos:estado`) y busca el `slug` por el nombre que dio la usuaria.
- Si el platillo no existe, pregunta si es nuevo (y en qué categoría o temporada) antes de seguir.
- Datos que hacen falta (pregunta solo lo que falte; no inventes):
  - **Diámetro del plato** en cm. Si no lo sabe: 27 (plato) o 18 (tazón) y deja la medida como no verificada.
  - ¿Plato o **tazón**? (caldos, sopas, cócteles → `--recipiente tazon`).
  - Alto aproximado de la comida (opcional).

## 2. Revisar la foto antes de procesar
Mírala (Read) y valida: cenital o casi cenital, plato centrado y llenando el encuadre, buena luz, enfocada.
Si no cumple, procésala igual si es usable, pero di qué foto convendría para un mejor resultado.

## 3. Procesar
```bash
npm run platillo:foto -- <slug> <ruta-foto> --diametro <cm> [--recipiente tazon] [--alto <cm>] [--medido] [--publicar]
```
- `--publicar` solo si la usuaria pidió publicarlo directo; si no, queda «En revisión».
- `--medido` solo si la usuaria midió el plato con cinta.
- `--encuadre 0.8` si el plato no llena la foto (proporción del lado que ocupa el plato).
- Genera `public/platillos/<slug>/{foto.jpg, modelo.glb, giro.mp4}` y `platillos-proceso/<slug>/{ficha.json, supabase.sql}`.

## 4. Verificar el resultado (obligatorio)
- Extrae 2 cuadros del video (`ffmpeg -ss 0.3 …` y `-ss 2.2 …`) y míralos: la foto debe verse encima del plato,
  con colores fieles y el borde del plato alineado. Si el borde no coincide, ajusta `--encuadre`.
- Revisa el reporte de presupuesto (peso, triángulos, escala). Ningún «✗».

## 5. Publicar
1. `npm run platillos:estado` (actualiza el tablero) y commit + push en la rama de trabajo.
2. Producción (Supabase): ejecuta el contenido de `platillos-proceso/<slug>/supabase.sql` con la herramienta
   `execute_sql` del proyecto Supabase `menu-3d-ar`. El menú se actualiza solo en ≤ 60 s.
3. Archivos (foto, modelo, video): llegan a producción con el despliegue de Vercel del commit
   (automático al fusionar a `main`; mientras tanto, despliegue de producción desde la rama).
4. Comprueba en producción `/platillo/<slug>`: la foto, el botón 3D y que el GLB responda 200.

## 6. Informar a la usuaria
Enlace al platillo, cuadro del video, estado (en revisión / publicado) y qué mejoraría el resultado.

## Límites que debes decir con claridad
- Con **una foto** el 3D es una **aproximación** (la foto real sobre un plato a escala, con volumen estimado).
  El sitio lo indica al cliente («Aproximación 3D a partir de una foto»).
- Para un 3D fiel por todos los lados: escaneo con KIRI Engine (gratis) → `npm run model:process`, origen «fotogrametría».
- IA generativa (Meshy/Tripo) requiere cuenta y créditos de pago de la usuaria; nunca la uses sin su autorización.
- **No** retoques la comida con IA generativa (no añadir, quitar ni «embellecer» ingredientes).
- Remotion es para video y requiere licencia de empresa (4+ personas); el video giratorio se hace gratis con
  `npm run platillo:video` (Playwright + ffmpeg).
