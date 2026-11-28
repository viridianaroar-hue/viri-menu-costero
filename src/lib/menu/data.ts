import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDriver } from "@/lib/storage";
import type { Category, Dish, Menu, Season } from "./schema";
import { localNow, seasonStatus } from "./seasons";

export const MENU_TAG = "menu";

/**
 * Lectura pública del menú, cacheada.
 * - Se invalida al instante cuando el administrador guarda (updateTag).
 * - Además se revalida cada ~minuto (revalidate: 60 s) por si hay varias instancias.
 */
export async function getMenu(): Promise<Menu> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  cacheTag(MENU_TAG);
  return getDriver().readMenu();
}

/** Lectura sin caché para el panel administrativo. */
export async function getMenuFresh(): Promise<Menu> {
  return getDriver().readMenu();
}

/**
 * Hora local del restaurante, cacheada como el menú (≤ 60 s): decide qué temporadas están activas
 * sin volver dinámica la página. El cliente vuelve a comprobar con su reloj (SeasonGate).
 */
export async function getRestaurantNow(timeZone: string): Promise<string> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  cacheTag(MENU_TAG);
  return localNow(timeZone);
}

/** Todas las categorías visibles (habituales y de temporada). */
export function visibleCategories(menu: Menu): Category[] {
  return menu.categories.filter((c) => c.visible).sort((a, b) => a.order - b.order);
}

/** Categorías del menú habitual (sin temporada). */
export function regularCategories(menu: Menu): Category[] {
  return visibleCategories(menu).filter((c) => !c.seasonId);
}

export function seasonCategories(menu: Menu, seasonId: string): Category[] {
  return visibleCategories(menu).filter((c) => c.seasonId === seasonId);
}

export function activeSeasons(menu: Menu, now: string): Season[] {
  return menu.seasons
    .filter((s) => seasonStatus(s, now) === "activa" && seasonCategories(menu, s.id).length > 0)
    .sort((a, b) => a.order - b.order);
}

export function dishesByCategory(menu: Menu, categoryId: string): Dish[] {
  return menu.dishes
    .filter((d) => d.categoryId === categoryId)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "es"));
}

/** Platillos con página propia: los de categorías visibles (habituales y de temporada). */
export function publicDishes(menu: Menu): Dish[] {
  const visible = new Set(visibleCategories(menu).map((c) => c.id));
  return menu.dishes.filter((d) => visible.has(d.categoryId));
}

/** Platillos del menú habitual. Los no disponibles se muestran como "Agotado". */
export function regularDishes(menu: Menu): Dish[] {
  const regular = new Set(regularCategories(menu).map((c) => c.id));
  return menu.dishes.filter((d) => regular.has(d.categoryId));
}

export function hasPublishedModel(d: Dish): boolean {
  return d.model.status === "publicado" && !!d.model.glbUrl;
}
