import type { SeasonTheme } from "@/lib/menu/schema";

/** Colores por tema. Texto siempre blanco sobre fondo oscuro (contraste AA). */
export const SEASON_STYLE: Record<SeasonTheme, { bg: string; accent: string; eyebrow: string }> = {
  navidad: {
    bg: "linear-gradient(160deg, #0F2E22 0%, #14402F 55%, #5E1414 130%)",
    accent: "#D8B24A",
    eyebrow: "Temporada navideña",
  },
  fin_de_anio: {
    bg: "linear-gradient(160deg, #0B0D12 0%, #1C2030 70%, #3A2F12 130%)",
    accent: "#E2C268",
    eyebrow: "Fin de año",
  },
  dia_de_muertos: {
    bg: "linear-gradient(160deg, #3A0F3F 0%, #5A1A4E 60%, #B5471B 130%)",
    accent: "#F2A23A",
    eyebrow: "Día de Muertos",
  },
  neutral: {
    bg: "linear-gradient(160deg, var(--brand-dark) 0%, var(--brand) 100%)",
    accent: "var(--accent)",
    eyebrow: "Menú de temporada",
  },
};

/** Guirnalda de esferas (Navidad). SVG ligero, sin imágenes externas. */
function Garland() {
  const balls = [
    { x: 6, c: "#B3261E" }, { x: 17, c: "#D8B24A" }, { x: 28, c: "#2F7A55" }, { x: 39, c: "#B3261E" },
    { x: 50, c: "#D8B24A" }, { x: 61, c: "#2F7A55" }, { x: 72, c: "#B3261E" }, { x: 83, c: "#D8B24A" }, { x: 94, c: "#2F7A55" },
  ];
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-0 h-14 w-full" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden>
      <path d="M0 2 Q 12.5 8 25 2 T 50 2 T 75 2 T 100 2" fill="none" stroke="#2F7A55" strokeWidth="1.2" />
      <path d="M0 2 Q 12.5 8 25 2 T 50 2 T 75 2 T 100 2" fill="none" stroke="#D8B24A" strokeWidth=".35" strokeDasharray="1 1.5" />
      {balls.map((b, i) => {
        const y = 2 + 6 * Math.sin(((b.x % 25) / 25) * Math.PI) * 0.62;
        return (
          <g key={i}>
            <line x1={b.x} y1={y} x2={b.x} y2={y + 2.2} stroke="#D8B24A" strokeWidth=".25" />
            <ellipse cx={b.x} cy={y + 3.6} rx="1.35" ry="1.6" fill={b.c} />
            <ellipse cx={b.x - 0.45} cy={y + 3.1} rx=".35" ry=".45" fill="#fff" opacity=".55" />
          </g>
        );
      })}
    </svg>
  );
}

/** Papel picado (Día de Muertos). */
function PapelPicado() {
  const colors = ["#F2A23A", "#E0457B", "#7B3FA0", "#2E9C8F", "#F2D23A"];
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-0 h-10 w-full" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
      {colors.concat(colors).map((c, i) => (
        <path key={i} d={`M${i * 10} 0 h10 v6 l-2.5 2 l-2.5 -2 l-2.5 2 l-2.5 -2 Z`} fill={c} opacity=".9" />
      ))}
    </svg>
  );
}

/** Nieve suave (CSS). Se desactiva con «reducir movimiento». */
function Snow({ count = 18 }: { count?: number }) {
  return (
    <div className="season-snow" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i * 0.7) % 9}s`, animationDuration: `${8 + (i % 5) * 1.6}s`, opacity: 0.35 + (i % 4) * 0.12 }} />
      ))}
    </div>
  );
}

function Confetti() {
  const colors = ["#E2C268", "#FFFFFF", "#C0C6D6"];
  return (
    <div className="season-snow" aria-hidden>
      {Array.from({ length: 22 }, (_, i) => (
        <i key={i} className="confetti" style={{ left: `${(i * 37) % 100}%`, background: colors[i % 3], animationDelay: `${(i * 0.5) % 8}s`, animationDuration: `${7 + (i % 4) * 1.5}s` }} />
      ))}
    </div>
  );
}

export function SeasonDecor({ theme, dense = false }: { theme: SeasonTheme; dense?: boolean }) {
  if (theme === "navidad") return (<><Garland /><Snow count={dense ? 26 : 16} /></>);
  if (theme === "fin_de_anio") return <Confetti />;
  if (theme === "dia_de_muertos") return <PapelPicado />;
  return null;
}
