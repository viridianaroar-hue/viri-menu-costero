/**
 * Vigencia de menús de temporada. Las fechas se guardan como hora local del restaurante
 * ("AAAA-MM-DDTHH:MM") y se comparan contra la hora actual en su zona horaria, así que
 * «del 1 de diciembre a las 00:00» significa lo mismo en el servidor y en el teléfono.
 */
import type { Season } from "./schema";

export type SeasonStatus = "borrador" | "proxima" | "activa" | "terminada" | "oculta";

export function localNow(timeZone: string, date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function seasonStatus(s: Season, now: string): SeasonStatus {
  if (!s.visible) return "oculta";
  if (!s.startsAt || !s.endsAt) return "borrador";
  if (now < s.startsAt) return "proxima";
  if (now >= s.endsAt) return "terminada";
  return "activa";
}

export const SEASON_STATUS_LABELS: Record<SeasonStatus, string> = {
  borrador: "Borrador (sin fechas)",
  proxima: "Programada",
  activa: "Activa",
  terminada: "Terminada",
  oculta: "Oculta",
};

const fmt = (v: string, withTime: boolean) => {
  const [d, t] = v.split("T");
  const [y, m, day] = d.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, day, 12));
  const txt = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }).format(date).replace(".", "");
  return withTime && t !== "00:00" ? `${txt}, ${t} h` : txt;
};

/** «1 dic – 6 ene» para mostrar al cliente. */
export function formatSeasonRange(s: Season, withTime = false): string {
  if (!s.startsAt || !s.endsAt) return "Fechas por definir";
  return `${fmt(s.startsAt, withTime)} – ${fmt(s.endsAt, withTime)}`;
}

/** «hasta el 6 ene» (último día con servicio: si termina a las 00:00, es el día anterior). */
export function formatSeasonUntil(s: Season): string {
  if (!s.endsAt) return "";
  let end = s.endsAt;
  if (end.endsWith("T00:00")) {
    const [y, m, d] = end.slice(0, 10).split("-").map(Number);
    const prev = new Date(Date.UTC(y, m - 1, d - 1, 12));
    end = `${prev.toISOString().slice(0, 10)}T23:59`;
  }
  return `hasta el ${fmt(end, false)}`;
}
