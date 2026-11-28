#!/usr/bin/env node
// Tablero de preparación 3D por platillo → docs/PLATILLOS-3D.md
// Uso: npm run platillos:estado
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const seed = JSON.parse(readFileSync("data/seed.json", "utf8"));
const cat = new Map(seed.categories.map((c) => [c.id, c]));
const season = new Map((seed.seasons ?? []).map((s) => [s.id, s.name]));
const yes = (b) => (b ? "✅" : "—");

const rows = seed.dishes
  .slice()
  .sort((a, b) => (cat.get(a.categoryId)?.order ?? 0) - (cat.get(b.categoryId)?.order ?? 0) || a.order - b.order)
  .map((d) => {
    const c = cat.get(d.categoryId);
    const section = c?.seasonId ? `${c.name} (${season.get(c.seasonId) ?? "temporada"})` : c?.name ?? "—";
    const dir = `public/platillos/${d.slug}`;
    const status = d.model?.status ?? "sin_modelo";
    const next = !d.photos?.length ? "Enviar foto cenital" : status === "en_revision" ? "Revisar y publicar" : status === "publicado" ? "Prueba en mesa" : "Generar modelo";
    return `| ${d.name} | \`${d.slug}\` | ${section} | ${yes(d.photos?.length)} | ${status}${d.model?.source ? ` (${d.model.source})` : ""} | ${d.dimensions?.diameterCm ? `Ø${d.dimensions.diameterCm} cm${d.dimensions.verified ? " ✔" : " (aprox.)"}` : "—"} | ${yes(existsSync(`${dir}/giro.mp4`))} | ${next} |`;
  });

const total = seed.dishes.length;
const withPhoto = seed.dishes.filter((d) => d.photos?.length).length;
const published = seed.dishes.filter((d) => d.model?.status === "publicado").length;

const md = `# Preparación 3D por platillo

_Generado con \`npm run platillos:estado\` — ${new Date().toISOString().slice(0, 10)}_

**${total} platillos** · ${withPhoto} con foto · ${published} con 3D publicado.

## Cómo enviar las fotos

1. **Una foto cenital por platillo** (desde arriba, a ~40 cm), plato **centrado y llenando el encuadre**, luz natural, sin flash.
2. Opcional pero recomendado: 2 fotos extra a 45° y de lado (sirven para revisar el volumen o para un escaneo futuro).
3. Indica el **diámetro del plato** (cm) y, si es tazón, su alto. Si no lo sabes, se usa 27 cm (plato) o 18 cm (tazón) como aproximación.
4. Envíalas en el chat diciendo el nombre del platillo. Yo las proceso con \`npm run platillo:foto\` y las publico.

## Estado

| Platillo | Slug | Sección | Foto | Modelo 3D | Medida | Video | Siguiente paso |
|---|---|---|---|---|---|---|---|
${rows.join("\n")}
`;
writeFileSync("docs/PLATILLOS-3D.md", md);
console.log(`✓ docs/PLATILLOS-3D.md (${total} platillos, ${withPhoto} con foto, ${published} con 3D publicado)`);
