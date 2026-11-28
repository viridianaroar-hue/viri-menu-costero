#!/usr/bin/env node
// Genera la copia estática para GitHub Pages en ./out:
//   /            → menú para clientes (inicio, catálogo, detalle, visor 3D y AR)
//   /reporte/    → reporte del proyecto (pages-site/reporte + capturas + QR)
//
// GitHub Pages solo sirve archivos estáticos, así que este script QUITA del árbol de trabajo
// el panel (/admin y sus componentes), las rutas de API y el proxy antes de compilar. Por eso exige --in-place:
// úsalo en CI (GitHub Actions) o en una copia del proyecto, nunca en tu carpeta de trabajo.
//
// El contenido sale de data/seed.json (sin Supabase). El sitio oficial con panel sigue en Vercel.
import { execSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

if (!process.argv.includes("--in-place")) {
  console.error("Este script borra el panel, la API, el proxy, robots y sitemap antes de compilar.\n" +
    "Ejecútalo solo en CI o en una copia: node scripts/pages/build-pages.mjs --in-place");
  process.exit(1);
}

const basePath = process.env.PAGES_BASE_PATH ?? "/viri-menu-costero";
const officialUrl = process.env.OFFICIAL_URL ?? "https://menu-costero.vercel.app";
const siteUrl = process.env.PAGES_SITE_URL ?? `https://viridianaroar-hue.github.io${basePath}`;

// robots/sitemap son rutas dinámicas; en la copia se reemplazan por un robots.txt estático.
for (const p of [
  "src/app/admin", "src/app/api", "src/proxy.ts", "src/components/admin",
  "src/app/robots.ts", "src/app/sitemap.ts", "out",
]) {
  rmSync(p, { recursive: true, force: true });
}

// Sin Cache Components, "use cache"/cacheLife/cacheTag no aplican: el contenido queda fijo al compilar.
const dataFile = "src/lib/menu/data.ts";
writeFileSync(dataFile, readFileSync(dataFile, "utf8")
  .replace(/^import \{[^}]*\} from "next\/cache";\n/m, "")
  .replace(/^\s*"use cache";\n/gm, "")
  .replace(/^\s*cache(Life|Tag)\(.*\);\n/gm, ""));

execSync("npx next build", {
  stdio: "inherit",
  env: {
    ...process.env,
    PAGES_EXPORT: "1",
    DATA_DRIVER: "file",
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_SITE_URL: siteUrl,
    NEXT_PUBLIC_STATIC_COPY_OF: officialUrl,
  },
});

cpSync("pages-site/reporte", "out/reporte", { recursive: true });
for (const [from, to] of [["docs/capturas", "out/reporte/capturas"], ["docs/qr", "out/reporte/qr"]]) {
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}
writeFileSync("out/.nojekyll", ""); // sirve /_next tal cual
// La copia no se indexa: el sitio oficial (Vercel) es la versión canónica.
writeFileSync("out/robots.txt", "User-agent: *\nDisallow: /\n");
console.log(`\n✓ Sitio estático listo en ./out (base ${basePath})`);
