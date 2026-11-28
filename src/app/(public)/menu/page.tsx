import type { Metadata } from "next";
import Link from "next/link";
import { toSummary } from "@/components/public/DishCard";
import { MenuBrowser } from "@/components/public/MenuBrowser";
import { SeasonGate } from "@/components/season/SeasonGate";
import { SeasonSection } from "@/components/season/SeasonSection";
import { activeSeasons, getMenu, getRestaurantNow, regularCategories, regularDishes, seasonCategories } from "@/lib/menu/data";

export const metadata: Metadata = { title: "Menú" };

export default async function MenuPage() {
  const menu = await getMenu();
  const categories = regularCategories(menu);
  const seasons = activeSeasons(menu, await getRestaurantNow(menu.settings.timezone));
  const order = new Map(categories.map((c, i) => [c.id, i]));
  const dishes = regularDishes(menu)
    .sort((a, b) => (order.get(a.categoryId)! - order.get(b.categoryId)!) || a.order - b.order)
    .map(toSummary);

  return (
    <>
      <header className="mx-auto flex max-w-3xl items-end justify-between px-4 pt-6 pb-1">
        <div>
          <Link href="/" className="text-xs font-semibold tracking-[0.24em] text-accent-ink uppercase">
            {menu.settings.restaurantName}
          </Link>
          <h1 className="font-display text-3xl font-semibold text-brand-dark">Menú</h1>
        </div>
      </header>
      {seasons.map((s) => (
        <SeasonGate key={s.id} startsAt={s.startsAt} endsAt={s.endsAt} timeZone={menu.settings.timezone}>
          <div className="mx-auto max-w-3xl px-4 pt-4">
            <SeasonSection
              season={s}
              categories={seasonCategories(menu, s.id)}
              dishes={menu.dishes.filter((d) => seasonCategories(menu, s.id).some((c) => c.id === d.categoryId)).sort((a, b) => a.order - b.order).map(toSummary)}
              currency={menu.settings.currency}
            />
          </div>
        </SeasonGate>
      ))}
      {seasons.length > 0 && (
        <p className="mx-auto max-w-3xl px-4 pt-8 text-xs font-semibold tracking-[0.24em] text-accent-ink uppercase">Menú habitual</p>
      )}
      <MenuBrowser categories={categories} dishes={dishes} currency={menu.settings.currency} />
    </>
  );
}
