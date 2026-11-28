import Link from "next/link";
import { notFound } from "next/navigation";
import { toSummary } from "@/components/public/DishCard";
import { SeasonSection } from "@/components/season/SeasonSection";
import { requireAdmin } from "@/lib/auth/server";
import { getMenuFresh, seasonCategories } from "@/lib/menu/data";
import { formatSeasonRange } from "@/lib/menu/seasons";

export async function generateStaticParams() {
  return [{ id: "__vacio__" }];
}

/** Vista previa de una temporada sin importar sus fechas (solo administradores). */
export default async function SeasonPreview({ params }: PageProps<"/admin/temporadas/[id]/vista">) {
  await requireAdmin();
  const { id } = await params;
  const menu = await getMenuFresh();
  const season = menu.seasons.find((t) => t.id === id);
  if (!season) notFound();
  const cats = seasonCategories(menu, season.id);
  const dishes = menu.dishes.filter((d) => cats.some((c) => c.id === d.categoryId)).sort((a, b) => a.order - b.order).map(toSummary);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/temporadas" className="text-sm text-brand">← Temporadas</Link>
      <p className="my-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        Vista previa: así la verán los clientes del <strong>{formatSeasonRange(season, true)}</strong>.
        {dishes.length === 0 && " Aún no tiene platillos: crea una categoría y asígnala a esta temporada."}
      </p>
      <SeasonSection season={season} categories={cats} dishes={dishes} currency={menu.settings.currency} showLink={false} />
    </div>
  );
}
