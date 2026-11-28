import { expect, test } from "@playwright/test";

const PASSWORD = "prueba-e2e-123";
test.describe.configure({ mode: "serial" });

/** Hora local del restaurante (CDMX) en formato datetime-local, con desfase en minutos. */
function cdmx(offsetMin: number) {
  const d = new Date(Date.now() + offsetMin * 60_000);
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

test("temporada: se activa por fechas, se decora y se separa del menú habitual", async ({ page }, info) => {
  const name = `Navidad ${info.project.name}`;
  await page.goto("/admin/login");
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  // 1) Crear la temporada (borrador) y programarla para que esté activa ahora
  await page.goto("/admin/temporadas", { waitUntil: "networkidle" });
  await expect(page.getByTestId("season-card").filter({ hasText: "Menú Navideño" })).toContainText("Borrador");
  await page.getByTestId("new-season").fill(name);
  await page.getByRole("button", { name: "Crear" }).click();
  const card = page.getByTestId("season-card").filter({ hasText: name });
  await expect(card).toBeVisible();
  await card.getByTestId("season-start").fill(cdmx(-60));
  await card.getByTestId("season-end").fill(cdmx(60 * 24));
  await card.getByTestId("season-save").click();
  await expect(page.getByText("Temporada guardada.")).toBeVisible();
  await expect(card).toContainText("Activa");

  // 2) Categoría de temporada + platillo
  await page.goto("/admin/categorias", { waitUntil: "networkidle" });
  const cat = `Cena navideña ${info.project.name}`;
  await page.getByTestId("new-category").fill(cat);
  await page.getByTestId("new-category-season").selectOption({ label: name });
  await page.getByRole("button", { name: "Agregar" }).click();
  await expect(page.locator(`input[value="${cat}"]`)).toBeVisible();

  await page.goto("/admin/platillos/nuevo", { waitUntil: "networkidle" });
  const dish = `Bacalao ${info.project.name}`;
  await page.getByTestId("f-name").fill(dish);
  await page.getByLabel("Categoría").selectOption({ label: `${cat} · ${name}` });
  await page.getByTestId("f-price").fill("420");
  await page.getByTestId("f-save").click();
  await expect(page.getByText("Guardado y publicado.")).toBeVisible();

  // 3) Público: sección decorada arriba del menú habitual, aviso en portada y página propia
  await page.goto("/menu");
  const section = page.getByTestId("season-section").filter({ hasText: name });
  await expect(section).toBeVisible();
  await expect(section).toHaveAttribute("data-theme", "navidad");
  await expect(section).toContainText(dish);
  await expect(page.getByText("Menú habitual", { exact: true })).toBeVisible();
  // El platillo de temporada no se mezcla con el menú habitual
  await expect(page.locator("#cat-entradas").getByText(dish)).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByTestId("season-banner").filter({ hasText: name })).toBeVisible();

  await page.goto("/admin/temporadas", { waitUntil: "networkidle" });
  const slug = (await page.getByTestId("season-card").filter({ hasText: name }).locator("p.text-xs").textContent())!.split(" · ")[0].replace("/temporada/", "").trim();
  await page.goto(`/temporada/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText(dish)).toBeVisible();

  // 4) Reprogramarla a futuro: desaparece del menú y su página anuncia la fecha
  await page.goto("/admin/temporadas", { waitUntil: "networkidle" });
  const card2 = page.getByTestId("season-card").filter({ hasText: name });
  await card2.getByTestId("season-start").fill(cdmx(60 * 24 * 3));
  await card2.getByTestId("season-end").fill(cdmx(60 * 24 * 6));
  await card2.getByTestId("season-save").click();
  await expect(card2).toContainText("Programada");
  await page.goto("/menu");
  await expect(page.getByTestId("season-section").filter({ hasText: name })).toHaveCount(0);
  await page.goto(`/temporada/${slug}`);
  await expect(page.getByTestId("season-closed")).toContainText("Muy pronto");
});
