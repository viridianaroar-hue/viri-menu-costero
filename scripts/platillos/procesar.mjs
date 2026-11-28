#!/usr/bin/env node
// Proceso estándar al recibir la foto de un platillo:
//   1. Foto mejorada (fiel, sin IA generativa)      → public/platillos/<slug>/foto.jpg
//   2. Modelo 3D aproximado a escala real            → public/platillos/<slug>/modelo.glb
//   3. Video giratorio para redes (opcional)         → public/platillos/<slug>/giro.mp4
//   4. Ficha del proceso + original                  → platillos-proceso/<slug>/ (no público)
//   5. Actualiza data/seed.json y escribe el SQL para Supabase (producción)
//
// Uso:
//   npm run platillo:foto -- <slug> <foto.jpg> [--diametro 27] [--alto 4] [--recipiente plato|tazon]
//                            [--encuadre 0.94] [--publicar] [--medido] [--sin-video]
//
// Recomendación de foto: cenital (desde arriba), plato centrado y llenando el encuadre, luz natural.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { buildReliefModel, enhancePhoto } from "./lib.mjs";
import { inspectGlb } from "../../src/lib/model/inspect-glb.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    diametro: { type: "string" },
    alto: { type: "string" },
    recipiente: { type: "string", default: "plato" },
    encuadre: { type: "string", default: "0.94" },
    publicar: { type: "boolean", default: false },
    medido: { type: "boolean", default: false },
    "sin-video": { type: "boolean", default: false },
  },
});
const [slug, photoPath] = positionals;
if (!slug || !photoPath) {
  console.error("Uso: npm run platillo:foto -- <slug> <foto.jpg> [--diametro 27] [--alto 4] [--recipiente plato|tazon] [--publicar]");
  process.exit(1);
}

const SEED = "data/seed.json";
const seed = JSON.parse(readFileSync(SEED, "utf8"));
const dish = seed.dishes.find((d) => d.slug === slug);
if (!dish) {
  console.error(`No existe un platillo con slug «${slug}». Consulta: npm run platillos:estado`);
  process.exit(1);
}

const vessel = values.recipiente === "tazon" ? "tazon" : "plato";
const diameterCm = Number(values.diametro ?? dish.dimensions?.diameterCm ?? (vessel === "tazon" ? 18 : 27));
const heightCm = values.alto ? Number(values.alto) : dish.dimensions?.heightCm;
const outDir = join("public/platillos", slug);
const workDir = join("platillos-proceso", slug); // ficha, SQL y original: fuera de la web pública
mkdirSync(outDir, { recursive: true });
mkdirSync(workDir, { recursive: true });
const url = (f) => `/platillos/${slug}/${f}`;

console.log(`\n▶ ${dish.name} (${slug}) · ${vessel} Ø${diameterCm} cm${heightCm ? ` · alto ${heightCm} cm` : ""}`);

// 1) Foto
const original = readFileSync(photoPath);
writeFileSync(join(workDir, "original.jpg"), original);
const photo = await enhancePhoto(original);
writeFileSync(join(outDir, "foto.jpg"), photo.web);
console.log(`  ✓ Foto mejorada ${photo.webSize.width}×${photo.webSize.height} (balance RGB ${photo.gains.join("/")})`);

// 2) Modelo 3D → pipeline estándar (escala, limpieza, Draco, presupuesto)
const raw = await buildReliefModel({
  texture: photo.texture, lum: photo.lum, diameterCm, heightCm, vessel, fill: Number(values.encuadre), name: dish.name,
});
const tmp = join(workDir, "modelo-crudo.glb");
writeFileSync(tmp, raw);
execFileSync(process.execPath, ["--no-warnings", "scripts/models/process-model.mjs", tmp, "--out", join(outDir, "modelo.glb"), "--diameter", String(diameterCm), "--jpeg"], { stdio: "inherit" });
execFileSync("rm", ["-f", tmp]);
const report = inspectGlb(readFileSync(join(outDir, "modelo.glb")).buffer);

// 3) Video giratorio (Playwright + ffmpeg; alternativa gratuita a Remotion)
let video = null;
if (!values["sin-video"]) {
  try {
    execFileSync(process.execPath, ["scripts/platillos/video-giro.mjs", join(outDir, "modelo.glb"), join(outDir, "giro.mp4")], { stdio: "inherit" });
    video = url("giro.mp4");
  } catch {
    console.warn("  ⚠ No se pudo generar el video (¿falta ffmpeg o Chromium?). El modelo y la foto sí quedaron listos.");
  }
}

// 4) Ficha y 5) datos
const now = new Date().toISOString();
const patch = {
  photos: [{ url: url("foto.jpg"), alt: dish.name, ...photo.webSize }],
  model: {
    glbUrl: url("modelo.glb"),
    status: values.publicar ? "publicado" : "en_revision",
    source: "foto_relieve",
    notes: "Foto real del platillo sobre vajilla a escala; el volumen de la comida es estimado.",
    report,
  },
  dimensions: { ...dish.dimensions, diameterCm, ...(heightCm ? { heightCm } : {}), verified: values.medido || !!dish.dimensions?.verified },
  updatedAt: now,
};
writeFileSync(join(workDir, "ficha.json"), JSON.stringify({ slug, name: dish.name, processedAt: now, vessel, diameterCm, heightCm, photoGains: photo.gains, video, model: report }, null, 2) + "\n");
Object.assign(dish, patch);
writeFileSync(SEED, JSON.stringify(seed, null, 2) + "\n");

const sql = `update public.menu_store
set data = jsonb_set(data, '{dishes}', (
  select jsonb_agg(case when d->>'id' = '${dish.id}' then d || '${JSON.stringify(patch).replace(/'/g, "''")}'::jsonb else d end)
  from jsonb_array_elements(data->'dishes') d
)), updated_at = now()
where id = 'default';`;
writeFileSync(join(workDir, "supabase.sql"), sql + "\n");

console.log(`\n✓ Publicable: ${outDir}/ (foto.jpg, modelo.glb${video ? ", giro.mp4" : ""})`);
console.log(`  Interno: ${workDir}/ (ficha.json, supabase.sql, original.jpg)`);
console.log(`  Estado del 3D: ${patch.model.status}. Producción: ejecutar ${workDir}/supabase.sql en Supabase y publicar los archivos (push + despliegue).`);
