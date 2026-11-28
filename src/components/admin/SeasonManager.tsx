"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteSeason, saveSeason } from "@/app/admin/actions";
import { SEASON_THEME_LABELS, SEASON_THEMES, type Season, type SeasonTheme } from "@/lib/menu/schema";
import { localNow, SEASON_STATUS_LABELS, seasonStatus } from "@/lib/menu/seasons";

const input = "mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-base sm:text-sm outline-none focus:border-brand";
const statusColor: Record<string, string> = {
  activa: "bg-emerald-100 text-emerald-800",
  proxima: "bg-sky-100 text-sky-800",
  borrador: "bg-zinc-100 text-zinc-700",
  terminada: "bg-zinc-200 text-zinc-600",
  oculta: "bg-zinc-200 text-zinc-600",
};

type Counts = Record<string, { categories: number; dishes: number }>;

export function SeasonManager({ seasons, counts, timeZone }: { seasons: Season[]; counts: Counts; timeZone: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newName, setNewName] = useState("");
  const [newTheme, setNewTheme] = useState<SeasonTheme>("navidad");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error ?? "Error" });
      router.refresh();
    });

  return (
    <div className={`max-w-3xl space-y-4 ${pending ? "opacity-70" : ""}`}>
      {msg && <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`} role="status">{msg.text}</p>}
      {seasons.length === 0 && <p className="rounded-2xl bg-white p-5 text-sm text-muted">Aún no hay temporadas.</p>}
      {seasons.map((t) => (
        <SeasonCard key={t.id} season={t} count={counts[t.id]} timeZone={timeZone} run={run} />
      ))}
      <form
        className="flex flex-wrap items-end gap-2 rounded-2xl border border-dashed border-line bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          run(() => saveSeason({ name: newName.trim(), theme: newTheme }), "Temporada creada como borrador. Define sus fechas para activarla.");
          setNewName("");
        }}
      >
        <label className="min-w-48 flex-1 text-sm">Nueva temporada
          <input className={input} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ej. Menú Navideño" data-testid="new-season" />
        </label>
        <label className="text-sm">Tema
          <select className={input} value={newTheme} onChange={(e) => setNewTheme(e.target.value as SeasonTheme)}>
            {SEASON_THEMES.map((th) => <option key={th} value={th}>{SEASON_THEME_LABELS[th]}</option>)}
          </select>
        </label>
        <button className="h-10 rounded-xl bg-brand px-4 text-sm font-semibold text-white">Crear</button>
      </form>
    </div>
  );
}

function SeasonCard({ season, count, timeZone, run }: {
  season: Season;
  count?: { categories: number; dishes: number };
  timeZone: string;
  run: (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) => void;
}) {
  const [s, setS] = useState(season);
  const status = seasonStatus(s, localNow(timeZone));
  const set = <K extends keyof Season>(k: K, v: Season[K]) => setS((x) => ({ ...x, [k]: v }));
  return (
    <div className="rounded-2xl border border-line bg-white p-5" data-testid="season-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-semibold text-brand-dark">{season.name}</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColor[status]}`}>{SEASON_STATUS_LABELS[status]}</span>
      </div>
      <p className="text-xs text-muted">/temporada/{season.slug} · {count?.categories ?? 0} categorías · {count?.dishes ?? 0} platillos</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Nombre<input className={input} value={s.name} onChange={(e) => set("name", e.target.value)} /></label>
        <label className="text-sm">Tema y decoración
          <select className={input} value={s.theme} onChange={(e) => set("theme", e.target.value as SeasonTheme)}>
            {SEASON_THEMES.map((th) => <option key={th} value={th}>{SEASON_THEME_LABELS[th]}</option>)}
          </select>
        </label>
        <label className="text-sm">Empieza
          <input type="datetime-local" className={input} value={s.startsAt ?? ""} onChange={(e) => set("startsAt", e.target.value || undefined)} data-testid="season-start" />
        </label>
        <label className="text-sm">Termina (deja de mostrarse)
          <input type="datetime-local" className={input} value={s.endsAt ?? ""} onChange={(e) => set("endsAt", e.target.value || undefined)} data-testid="season-end" />
        </label>
        <label className="text-sm sm:col-span-2">Frase de presentación
          <input className={input} value={s.tagline} maxLength={160} onChange={(e) => set("tagline", e.target.value)} placeholder="Ej. Sabores del mar para celebrar en familia" />
        </label>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={s.visible} onChange={(e) => set("visible", e.target.checked)} /> Publicar en sus fechas
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button onClick={() => run(() => saveSeason(s), "Temporada guardada.")} className="h-10 rounded-xl bg-brand px-4 text-sm font-semibold text-white" data-testid="season-save">
          Guardar
        </button>
        <Link href={`/admin/temporadas/${season.id}/vista`} className="h-10 rounded-xl border border-line px-4 text-sm leading-10 text-brand">
          Vista previa
        </Link>
        <button
          onClick={() => confirm(`¿Eliminar «${season.name}»?`) && run(() => deleteSeason(season.id), "Temporada eliminada.")}
          className="ml-auto text-sm text-red-700"
        >
          Eliminar
        </button>
      </div>
    </div>
  );
}
