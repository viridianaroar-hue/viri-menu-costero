// Herramientas del proceso «foto del platillo → foto mejorada + modelo 3D aproximado».
// Sin IA generativa: la foto solo se corrige (luz, color, nitidez); no se inventa comida.
import { Document, NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// ─────────────────────────── Foto ───────────────────────────

/**
 * Corrección fiel al platillo: orientación EXIF, balance de blancos suave (mundo gris al 50 %),
 * contraste y saturación moderados, nitidez. Devuelve la foto para web (≤ 2000 px) y una
 * versión cuadrada centrada para la textura del modelo.
 */
export async function enhancePhoto(input, { textureSize = 1536 } = {}) {
  const base = sharp(input, { failOn: "none" }).rotate();
  const { channels } = await base.clone().stats();
  const [r, g, b] = channels.map((c) => c.mean);
  const avg = (r + g + b) / 3;
  const gain = (m) => Math.min(1.12, Math.max(0.9, 1 + ((avg / m) - 1) * 0.5));

  const corrected = base
    .linear([gain(r), gain(g), gain(b)], [0, 0, 0])
    .linear(1.06, -128 * 0.06) // +6 % contraste
    .modulate({ saturation: 1.08, brightness: 1.02 })
    .sharpen({ sigma: 0.9, m1: 0.6, m2: 2 });

  const buf = await corrected.clone().toBuffer();
  const meta = await sharp(buf).metadata();

  const web = await sharp(buf).resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  const webMeta = await sharp(web).metadata();

  const side = Math.min(meta.width, meta.height);
  const square = sharp(buf).extract({
    left: Math.round((meta.width - side) / 2),
    top: Math.round((meta.height - side) / 2),
    width: side,
    height: side,
  });
  const texture = await square.clone().resize(textureSize, textureSize).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  // Mapa de luminancia suavizado: se usa para dar relieve aproximado a la comida.
  const lum = await square.clone().resize(96, 96).greyscale().blur(2.2).raw().toBuffer();

  return {
    web,
    webSize: { width: webMeta.width, height: webMeta.height },
    texture,
    lum: { data: lum, size: 96 },
    gains: [gain(r), gain(g), gain(b)].map((x) => +x.toFixed(3)),
  };
}

// ─────────────────────────── Modelo 3D ───────────────────────────

// Perfiles normalizados (radio 1) a partir de la vajilla demo. [r, y]
const PLATE = {
  radius: 0.135,
  top: [[0, 0.0075], [0.06, 0.0075], [0.085, 0.0078], [0.096, 0.0098], [0.108, 0.016], [0.122, 0.0215], [0.1335, 0.0252], [0.135, 0.0262]],
  body: [
    [0.0, 0.0075], [0.06, 0.0075], [0.085, 0.0078], [0.096, 0.0098], [0.108, 0.016],
    [0.122, 0.0215], [0.1335, 0.0252], [0.135, 0.0262], [0.1352, 0.0248], [0.134, 0.0232],
    [0.124, 0.0185], [0.1, 0.0085], [0.07, 0.0042], [0.068, 0.0], [0.063, 0.0], [0.061, 0.0035], [0.0, 0.0035],
  ],
};
const BOWL = {
  radius: 0.09,
  height: 0.075,
  body: [
    [0.0, 0.009], [0.045, 0.009], [0.047, 0.0], [0.052, 0.0], [0.055, 0.006], [0.07, 0.02],
    [0.083, 0.042], [0.0895, 0.065], [0.09, 0.075], [0.0875, 0.075], [0.0865, 0.066],
    [0.081, 0.045], [0.068, 0.025], [0.05, 0.014], [0.0, 0.012],
  ],
};

function interp(profile, r) {
  if (r <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [r1, y1] = profile[i];
    const [r0, y0] = profile[i - 1];
    if (r <= r1) return y0 + ((r - r0) / (r1 - r0)) * (y1 - y0);
  }
  return profile.at(-1)[1];
}

function sampleLum(lum, u, v) {
  const x = Math.min(lum.size - 1, Math.max(0, Math.round(u * (lum.size - 1))));
  const y = Math.min(lum.size - 1, Math.max(0, Math.round(v * (lum.size - 1))));
  return lum.data[y * lum.size + x] / 255;
}

function addMesh(doc, buffer, scene, geo, material, name) {
  const prim = doc.createPrimitive().setMaterial(material);
  const acc = (key, arr, type) => doc.createAccessor(`${name}_${key}`).setArray(arr).setType(type).setBuffer(buffer);
  prim.setAttribute("POSITION", acc("pos", new Float32Array(geo.attributes.position.array), "VEC3"));
  prim.setAttribute("NORMAL", acc("nor", new Float32Array(geo.attributes.normal.array), "VEC3"));
  if (geo.attributes.uv) prim.setAttribute("TEXCOORD_0", acc("uv", new Float32Array(geo.attributes.uv.array), "VEC2"));
  prim.setIndices(acc("idx", new Uint32Array(geo.index.array), "SCALAR"));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
}

function lathe(profile, scale, segments = 128) {
  let g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * scale, y * scale)), segments);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-7);
  g.computeVertexNormals();
  return g;
}

/**
 * Superficie superior texturizada con la foto cenital: sigue el perfil de la vajilla y,
 * en el centro, levanta un domo suave modulado por la luminancia de la foto (relieve estimado).
 */
function topSkin({ R, heightAt, foodRadius, foodHeight, lum, fill, rings = 64, segments = 160 }) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= rings; i++) {
    const r = (i / rings) * R;
    for (let j = 0; j <= segments; j++) {
      const t = (j / segments) * Math.PI * 2;
      const x = r * Math.cos(t);
      const z = r * Math.sin(t);
      const u = 0.5 + (x / R) * 0.5 * fill;
      const v = 0.5 + (z / R) * 0.5 * fill;
      let y = heightAt(r) + 0.0004;
      if (r < foodRadius) {
        const k = r / foodRadius;
        const dome = Math.pow(1 - k * k, 0.7);
        const edge = Math.min(1, (1 - k) / 0.12); // borde suave hacia el plato
        y += foodHeight * dome * (0.72 + 0.56 * sampleLum(lum, u, v)) * Math.min(1, edge);
      }
      pos.push(x, y, z);
      uv.push(u, v);
    }
  }
  const row = segments + 1;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segments; j++) {
      const a = i * row + j, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, b, c, b, d, c); // normales hacia arriba (+Y)
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Construye el GLB (metros) de un plato o tazón a la medida real con la foto encima.
 * @param {"plato"|"tazon"} vessel
 */
export async function buildReliefModel({ texture, lum, diameterCm, heightCm, vessel = "plato", fill = 0.94, name = "Platillo" }) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(name);
  doc.getRoot().setDefaultScene(scene);
  const R = diameterCm / 200;

  const ceramic = doc.createMaterial("Vajilla").setBaseColorFactor([0.95, 0.93, 0.89, 1]).setRoughnessFactor(0.22).setMetallicFactor(0);
  const tex = doc.createTexture("Foto").setImage(new Uint8Array(texture)).setMimeType("image/jpeg");
  const food = doc.createMaterial("Platillo (foto)").setBaseColorTexture(tex).setRoughnessFactor(0.55).setMetallicFactor(0);

  if (vessel === "tazon") {
    const s = R / BOWL.radius;
    addMesh(doc, buffer, scene, lathe(BOWL.body, s), ceramic, "Tazon");
    const surfaceY = 0.056 * s;
    const inner = 0.0835 * s;
    const relief = Math.max(0.002, Math.min(0.012, ((heightCm ?? 0) / 100) - BOWL.height * s));
    addMesh(doc, buffer, scene, topSkin({
      R: inner, heightAt: () => surfaceY, foodRadius: inner * 0.98, foodHeight: relief || 0.004, lum, fill: fill * 0.93,
    }), food, "Superficie");
  } else {
    const s = R / PLATE.radius;
    const top = PLATE.top.map(([r, y]) => [r * s, y * s]);
    addMesh(doc, buffer, scene, lathe(PLATE.body, s), ceramic, "Plato");
    const centerY = top[0][1];
    const foodHeight = Math.max(0.008, ((heightCm ?? diameterCm * 0.13) / 100) - centerY);
    addMesh(doc, buffer, scene, topSkin({
      R: R * 0.995, heightAt: (r) => interp(top, r), foodRadius: R * 0.66, foodHeight, lum, fill,
    }), food, "Platillo");
  }

  return new NodeIO().writeBinary(doc);
}
