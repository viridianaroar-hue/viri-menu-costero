import { SeasonManager } from "@/components/admin/SeasonManager";
import { requireAdmin } from "@/lib/auth/server";
import { getMenuFresh } from "@/lib/menu/data";

export default async function SeasonsPage() {
  await requireAdmin();
  const menu = await getMenuFresh();
  const counts = Object.fromEntries(
    menu.seasons.map((t) => {
      const cats = menu.categories.filter((c) => c.seasonId === t.id);
      return [t.id, { categories: cats.length, dishes: menu.dishes.filter((d) => cats.some((c) => c.id === d.categoryId)).length }];
    }),
  );
  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-brand-dark">Temporadas</h1>
      <p className="mb-5 max-w-2xl text-sm text-muted">
        Menús por tiempo limitado (Navidad, Fin de año…), separados del menú habitual y decorados según el tema. Se activan y
        desactivan solos en las fechas indicadas (hora de {menu.settings.timezone.replace("America/", "").replace("_", " ")}).
        Para agregar platillos: crea una categoría en «Categorías» y asígnala a la temporada.
      </p>
      <SeasonManager seasons={[...menu.seasons].sort((a, b) => a.order - b.order)} counts={counts} timeZone={menu.settings.timezone} />
    </div>
  );
}
