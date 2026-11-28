import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { toSummary } from "@/components/public/DishCard";
import { SEASON_STYLE, SeasonDecor } from "@/components/season/SeasonDecor";
import { SeasonGate } from "@/components/season/SeasonGate";
import { SeasonSection } from "@/components/season/SeasonSection";
import { getMenu, getRestaurantNow, seasonCategories } from "@/lib/menu/data";
import { formatSeasonRange, seasonStatus } from "@/lib/menu/seasons";

export async function generateStaticParams() {
  const menu = await getMenu();
  const slugs = menu.seasons.filter((s) => s.visible).map((s) => ({ slug: s.slug }));
  return slugs.length ? slugs : [{ slug: "__vacio__" }];
}

export async function generateMetadata({ params }: PageProps<"/temporada/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const season = (await getMenu()).seasons.find((s) => s.slug === slug && s.visible);
  return season ? { title: season.name, description: season.tagline || undefined } : { title: "Temporada no encontrada" };
}

export default function SeasonPage({ params }: PageProps<"/temporada/[slug]">) {
  return (
    <Suspense fallback={<div className="skeleton mx-auto mt-4 h-96 max-w-3xl rounded-3xl" />}>
      <SeasonContent params={params} />
    </Suspense>
  );
}

async function SeasonContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const menu = await getMenu();
  const season = menu.seasons.find((s) => s.slug === slug && s.visible);
  if (!season) notFound();
  const tz = menu.settings.timezone;
  const status = seasonStatus(season, await getRestaurantNow(tz));
  const cats = seasonCategories(menu, season.id);
  const dishes = menu.dishes
    .filter((d) => cats.some((c) => c.id === d.categoryId))
    .sort((a, b) => a.order - b.order)
    .map(toSummary);

  const closed = (
    <ClosedNotice
      theme={season.theme}
      name={season.name}
      text={
        status === "proxima"
          ? `Muy pronto: disponible del ${formatSeasonRange(season, true)}.`
          : status === "terminada"
            ? "Esta temporada ya terminó. ¡Gracias por acompañarnos!"
            : "Muy pronto daremos a conocer las fechas."
      }
    />
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4">
      <Link href="/menu" className="text-sm font-medium text-brand">← Menú habitual</Link>
      <div className="mt-3">
        {status === "activa" ? (
          <SeasonGate startsAt={season.startsAt} endsAt={season.endsAt} timeZone={tz}>
            <SeasonSection season={season} categories={cats} dishes={dishes} currency={menu.settings.currency} headingLevel={1} showLink={false} />
          </SeasonGate>
        ) : (
          closed
        )}
      </div>
    </div>
  );
}

function ClosedNotice({ theme, name, text }: { theme: keyof typeof SEASON_STYLE; name: string; text: string }) {
  const style = SEASON_STYLE[theme];
  return (
    <section className="relative overflow-hidden rounded-3xl px-5 pt-14 pb-8 text-white" style={{ background: style.bg }} data-testid="season-closed">
      <SeasonDecor theme={theme} />
      <p className="relative text-[0.7rem] font-semibold tracking-[0.3em] uppercase" style={{ color: style.accent }}>{style.eyebrow}</p>
      <h1 className="relative mt-1 font-display text-[1.9rem] font-semibold">{name}</h1>
      <p className="relative mt-2 text-white/85">{text}</p>
    </section>
  );
}
