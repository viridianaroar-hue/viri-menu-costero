"use client";

import { IconCollapse, IconExpand, IconEye, IconMinus, IconPause, IconPlay, IconPlus, IconRotate } from "@/components/icons";

export const VIEWS = [
  { id: "tres-cuartos", label: "3/4", orbit: "25deg 62deg auto" },
  { id: "arriba", label: "Arriba", orbit: "0deg 8deg auto" },
  { id: "lateral", label: "Lado", orbit: "35deg 84deg auto" },
] as const;

const btn = "grid h-10 w-10 place-items-center rounded-full bg-white/90 text-brand shadow-md backdrop-blur transition active:scale-95";

/** Controles táctiles grandes: zoom, vistas rápidas, giro, reinicio y pantalla completa. */
export function ViewerControls({
  view,
  rotating,
  expanded,
  onZoom,
  onView,
  onToggleRotate,
  onReset,
  onToggleExpand,
}: {
  view: number;
  rotating: boolean;
  expanded: boolean;
  onZoom: (dir: 1 | -1) => void;
  onView: () => void;
  onToggleRotate: () => void;
  onReset: () => void;
  onToggleExpand: () => void;
}) {
  return (
    <div className="absolute right-3 bottom-3 z-10 flex flex-col gap-2" data-testid="viewer-controls">
      <button type="button" className={btn} onClick={onToggleExpand} aria-label={expanded ? "Salir de pantalla completa" : "Pantalla completa"} data-testid="ctl-expand">
        {expanded ? <IconCollapse className="h-5 w-5" /> : <IconExpand className="h-5 w-5" />}
      </button>
      <button type="button" className={btn} onClick={() => onZoom(1)} aria-label="Acercar" data-testid="ctl-zoom-in">
        <IconPlus className="h-5 w-5" />
      </button>
      <button type="button" className={btn} onClick={() => onZoom(-1)} aria-label="Alejar" data-testid="ctl-zoom-out">
        <IconMinus className="h-5 w-5" />
      </button>
      <button type="button" className={`${btn} w-auto gap-1 px-3 text-xs font-semibold`} onClick={onView} aria-label={`Cambiar vista (actual: ${VIEWS[view].label})`} data-testid="ctl-view">
        <IconEye className="h-4.5 w-4.5" /> {VIEWS[view].label}
      </button>
      <button type="button" className={btn} onClick={onToggleRotate} aria-label={rotating ? "Detener giro" : "Girar automáticamente"} data-testid="ctl-rotate">
        {rotating ? <IconPause className="h-5 w-5" /> : <IconPlay className="h-5 w-5" />}
      </button>
      <button type="button" className={btn} onClick={onReset} aria-label="Reiniciar vista" data-testid="ctl-reset">
        <IconRotate className="h-5 w-5" />
      </button>
    </div>
  );
}
