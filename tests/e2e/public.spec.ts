import { expect, test, type Page } from "@playwright/test";

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "sin scroll horizontal").toBeLessThanOrEqual(1);
}

test("inicio: marca, aviso demo y acceso al menú", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("note")).toContainText("demostración");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByTestId("cta-menu").click();
  await expect(page).toHaveURL(/\/menu$/);
});

test("catálogo: búsqueda y filtro 3D", async ({ page }) => {
  await page.goto("/menu");
  const cards = page.getByTestId("dish-card");
  await expect(cards.first()).toBeVisible();
  const total = await cards.count();
  expect(total).toBeGreaterThan(5);
  await page.getByPlaceholder("Buscar platillo o ingrediente").fill("camaron");
  await expect(page.getByText(/^\d+ platillos?$/)).toBeVisible();
  expect(await cards.count()).toBeLessThan(total);
  await page.getByPlaceholder("Buscar platillo o ingrediente").fill("");
  await page.getByRole("button", { name: "En 3D" }).click();
  await expect(cards.first()).toContainText("3D · AR");
  for (const c of await cards.all()) await expect(c).toContainText("3D · AR");
  await noHorizontalOverflow(page);
});

test("detalle: visor 3D carga el modelo a escala real", async ({ page }) => {
  await page.goto("/platillo/ceviche-de-camaron");
  await expect(page.getByTestId("dish-price")).toHaveText("$165");
  await expect(page.getByText("Información pendiente de confirmar")).toBeVisible();
  await page.getByTestId("btn-3d").click();
  await page.waitForFunction(() => (document.querySelector("model-viewer") as unknown as { loaded: boolean })?.loaded, null, { timeout: 30_000 });
  const info = await page.evaluate(() => {
    const el = document.querySelector("model-viewer") as unknown as { ar: boolean; arScale: string; getDimensions(): { x: number; y: number; z: number } };
    const d = el.getDimensions();
    return { ar: el.ar, arScale: el.arScale, x: d.x, z: d.z };
  });
  expect(info.ar).toBe(true);
  expect(info.arScale).toBe("fixed");
  expect(info.x).toBeCloseTo(0.27, 2);
  expect(info.z).toBeCloseTo(0.27, 2);
  await noHorizontalOverflow(page);
  await page.getByTestId("back-to-menu").click();
  await expect(page).toHaveURL(/\/menu/);
});

test("detalle: platillo inexistente muestra 404 amigable", async ({ page }) => {
  await page.goto("/platillo/no-existe");
  await expect(page.getByText("No encontramos esta página")).toBeVisible();
});

test("SEO y seguridad básica", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  const res = await request.get("/menu");
  expect(res.headers()["permissions-policy"]).toContain("xr-spatial-tracking=(self)");
  expect((await request.get("/api/admin/export")).status()).toBe(401);
  expect((await request.put("/api/admin/upload/fotos/x.jpg", { data: "x" })).status()).toBe(401);
  expect((await request.get("/api/files/../../package.json")).status()).toBe(404);
});

test("AR: pide permiso de cámara antes de abrir la vista en mesa", async ({ page }, info) => {
  test.skip(info.project.name !== "android", "La vía AR se detecta con agente de usuario Android");
  await page.goto("/platillo/ceviche-de-camaron");
  await page.getByTestId("btn-ar").click();
  const sheet = page.getByTestId("camera-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("Usaremos la cámara de tu teléfono");
  await expect(sheet).toContainText("no grabamos ni guardamos imágenes");
  await expect(sheet).toContainText("Tamaño real");
  await page.getByTestId("ar-resizable").check({ force: true });
  await expect(sheet).toContainText("Tamaño ajustable");
  await page.getByTestId("camera-later").click();
  await expect(sheet).toBeHidden();
  // Al cerrar, sigue cargando el 3D como alternativa
  await page.waitForFunction(() => (document.querySelector("model-viewer") as unknown as { loaded: boolean })?.loaded, null, { timeout: 30_000 });
});

test("visor 3D: zoom, vistas, giro y pantalla completa", async ({ page }) => {
  await page.goto("/platillo/sopa-de-mariscos");
  await page.getByTestId("btn-3d").click();
  await page.waitForFunction(() => (document.querySelector("model-viewer") as unknown as { loaded: boolean })?.loaded, null, { timeout: 30_000 });
  const fov = () => page.evaluate(() => (document.querySelector("model-viewer") as unknown as { getFieldOfView(): number }).getFieldOfView());
  const before = await fov();
  await page.getByTestId("ctl-zoom-in").click();
  await expect.poll(fov, { timeout: 5_000 }).toBeLessThan(before);
  await page.getByTestId("ctl-view").click();
  await expect(page.getByTestId("ctl-view")).toContainText("Arriba");
  // Cambiar de vista detiene el giro; el botón lo reactiva.
  await expect(page.locator("model-viewer")).not.toHaveAttribute("auto-rotate", /.*/);
  await page.getByTestId("ctl-rotate").click();
  await expect(page.locator("model-viewer")).toHaveAttribute("auto-rotate", "");
  await page.getByTestId("ctl-expand").click();
  const vp = page.viewportSize()!;
  const box = await page.getByTestId("viewer-stage").boundingBox();
  expect(Math.round(box!.height)).toBe(vp.height);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("ctl-expand")).toHaveAttribute("aria-label", "Pantalla completa");
  await page.getByTestId("ctl-reset").click();
  await expect(page.getByTestId("ctl-view")).toContainText("3/4");
});
