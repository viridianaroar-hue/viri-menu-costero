#!/usr/bin/env node
// Video giratorio (turntable) de un modelo GLB: Chromium (Playwright) renderiza con model-viewer
// y ffmpeg une los cuadros en MP4 H.264 apto para redes. Alternativa gratuita a Remotion.
// Uso: node scripts/platillos/video-giro.mjs modelo.glb salida.mp4 [--segundos 4] [--lado 1080]
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { createRequire } from "node:module";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { segundos: { type: "string", default: "4" }, lado: { type: "string", default: "1080" } } });
const [glb, out] = positionals;
if (!glb || !out) {
  console.error("Uso: node scripts/platillos/video-giro.mjs modelo.glb salida.mp4");
  process.exit(1);
}
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = resolve(".");
const fps = 30;
const frames = Math.round(Number(values.segundos) * fps);
const side = Number(values.lado);

const types = { ".js": "text/javascript", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".html": "text/html" };
const page = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:radial-gradient(90% 80% at 50% 40%,#fff 0%,#F7F5F0 70%,#E9E4D8 100%)}
model-viewer{width:${side}px;height:${side}px;--poster-color:transparent}</style>
<script>self.ModelViewerElement={dracoDecoderLocation:"/public/vendor/draco/"}</script>
<script type="module" src="/node_modules/@google/model-viewer/dist/model-viewer.min.js"></script></head><body>
<model-viewer id="mv" src="/modelo.glb" camera-orbit="0deg 58deg auto" interpolation-decay="1" shadow-intensity="1" shadow-softness="0.85"
 exposure="1.05" environment-image="neutral" tone-mapping="neutral" interaction-prompt="none"></model-viewer></body></html>`;

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/") return res.end(page);
  const file = path === "/modelo.glb" ? resolve(glb) : join(root, path);
  if (!file.startsWith(root) && file !== resolve(glb)) return res.writeHead(403).end();
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
}).listen(0);
const port = server.address().port;

const dir = mkdtempSync(join(tmpdir(), "giro-"));
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const browser = await chromium.launch({ executablePath, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: side, height: side } });
  await p.goto(`http://localhost:${port}/`);
  await p.waitForFunction(() => document.querySelector("#mv")?.loaded, null, { timeout: 60_000 });
  const el = p.locator("#mv");
  for (let i = 0; i < frames; i++) {
    const theta = (i / frames) * 360;
    await p.evaluate((t) => {
      const mv = document.querySelector("#mv");
      mv.cameraOrbit = `${t}deg 58deg auto`;
      mv.jumpCameraToGoal();
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, theta);
    await el.screenshot({ path: join(dir, `f${String(i).padStart(4, "0")}.png`) });
  }
} finally {
  await browser.close();
  server.close();
}
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(dir, "f%04d.png"),
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", out]);
rmSync(dir, { recursive: true, force: true });
console.log(`  ✓ Video giratorio ${values.segundos} s · ${side}×${side} → ${out}`);
