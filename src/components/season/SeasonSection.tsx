import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { DishCard, type DishSummary } from "@/components/public/DishCard";
import { formatSeasonUntil } from "@/lib/menu/seasons";
import type { Category, Season } from "@/lib/menu/schema";
import { SEASON_STYLE, SeasonDecor } from "./SeasonDecor";

/** Bloque del menú de temporada: decorado y separado del menú habitual. */
export function SeasonSection({
  season,
  categories,
  dishes,
  currency,
  headingLevel = 2,
  showLink = true,
}: {
  season: Season;
  categories: Category[];
  dishes: DishSummary[];
  currency: string;
  headingLevel?: 1 | 2;
  showLink?: boolean;
}) {
  const style = SEASON_STYLE[season.theme];
  const H = headingLevel === 1 ? "h1" : "h2";
  return (
    <section
      className="relative overflow-hidden rounded-3xl text-white shadow-[0_18px_40px_-20px_rgba(0,0,0,.55)]"
      style={{ background: style.bg }}
      aria-labelledby={`season-${season.slug}`}
      data-testid="season-section"
      data-theme={season.theme}
    >
      <SeasonDecor theme={season.theme} />
      <div className="relative px-4 pt-14 pb-5 sm:px-6">
        <p className="text-[0.7rem] font-semibold tracking-[0.3em] uppercase" style={{ color: style.accent }}>
          {style.eyebrow}
        </p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <H id={`season-${season.slug}`} className="font-display text-[1.9rem] leading-tight font-semibold">
            {season.name}
          </H>
          {season.endsAt && (
            <span className="rounded-full border px-3 py-1 text-xs font-medium" style={{ borderColor: style.accent, color: style.accent }}>
              Disponible {formatSeasonUntil(season)}
            </span>
          )}
        </div>
        {season.tagline && <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-white/85">{season.tagline}</p>}

        {categories.map((c) => {
          const items = dishes.filter((d) => d.categoryId === c.id);
          if (!items.length) return null;
          return (
            <div key={c.id} className="mt-6">
              <h3 className="mb-3 flex items-center gap-3 font-display text-lg font-semibold">
                {c.name}
                <span className="h-px flex-1" style={{ background: `linear-gradient(90deg, ${style.accent}, transparent)` }} />
              </h3>
              <div className="grid gap-3 text-ink md:grid-cols-2">
                {items.map((d) => (
                  <DishCard key={d.id} dish={d} currency={currency} />
                ))}
              </div>
            </div>
          );
        })}

        {showLink && (
          <Link
            href={`/temporada/${season.slug}`}
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold"
            style={{ color: style.accent }}
          >
            Ver {season.name.toLowerCase()} completo <IconArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </section>
  );
}

/** Aviso compacto para la portada. */
export function SeasonBanner({ season }: { season: Season }) {
  const style = SEASON_STYLE[season.theme];
  return (
    <Link
      href={`/temporada/${season.slug}`}
      className="relative block overflow-hidden rounded-3xl p-5 pt-12 text-white shadow-[0_14px_34px_-18px_rgba(0,0,0,.6)] transition active:scale-[.99]"
      style={{ background: style.bg }}
      data-testid="season-banner"
    >
      <SeasonDecor theme={season.theme} />
      <span className="relative block text-[0.68rem] font-semibold tracking-[0.3em] uppercase" style={{ color: style.accent }}>
        {style.eyebrow}
      </span>
      <span className="relative mt-1 block font-display text-2xl font-semibold">{season.name}</span>
      {season.tagline && <span className="relative mt-1 block text-sm text-white/85">{season.tagline}</span>}
      <span className="relative mt-3 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: style.accent }}>
        Ver menú {season.endsAt ? `· ${formatSeasonUntil(season)}` : ""} <IconArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}
