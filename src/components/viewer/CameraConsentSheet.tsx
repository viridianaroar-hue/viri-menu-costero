"use client";

import { IconAR, IconCamera, IconX } from "@/components/icons";
import type { ArPath } from "./ar-support";

export type ConsentStep = "ask" | "requesting" | "ready" | "denied" | "unavailable";

const WHO_OPENS: Record<Exclude<ArPath, "none">, string> = {
  webxr: "Tu navegador te pedirá permiso para usar la cámara.",
  "quick-look": "Se abrirá la cámara de tu iPhone (AR Quick Look).",
  "scene-viewer": "Se abrirá la cámara en el visor AR de Google.",
};

/**
 * Paso explícito antes de abrir la cámara: explica para qué se usa, pide el permiso
 * (en la vía WebXR) y deja elegir entre tamaño real o ajustable.
 */
export function CameraConsentSheet({
  path,
  step,
  modelReady,
  resizable,
  onResizable,
  onAllow,
  onPlace,
  onClose,
}: {
  path: Exclude<ArPath, "none">;
  step: ConsentStep;
  modelReady: boolean;
  resizable: boolean;
  onResizable: (v: boolean) => void;
  onAllow: () => void;
  onPlace: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center" role="dialog" aria-modal="true" aria-labelledby="cam-title" data-testid="camera-sheet">
      <div className="fade-up w-full max-w-md rounded-3xl bg-card p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent/20 text-brand-dark">
            <IconCamera className="h-6 w-6" />
          </span>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-muted" aria-label="Cerrar">
            <IconX className="h-5 w-5" />
          </button>
        </div>

        {step === "denied" ? (
          <>
            <h2 id="cam-title" className="mt-3 font-display text-xl font-semibold text-brand-dark">La cámara está bloqueada</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/85">
              Para ver el platillo en tu mesa, permite la cámara para este sitio: toca el candado junto a la dirección del navegador → <strong>Permisos</strong> → <strong>Cámara</strong> → Permitir. Después vuelve a tocar «Ver en mi mesa».
            </p>
            <button type="button" onClick={onClose} className="mt-5 h-12 w-full rounded-full bg-brand font-semibold text-white">Seguir en 3D</button>
          </>
        ) : step === "unavailable" ? (
          <>
            <h2 id="cam-title" className="mt-3 font-display text-xl font-semibold text-brand-dark">No encontramos una cámara disponible</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/85">Cierra otras apps que estén usando la cámara e inténtalo de nuevo, o explora el platillo en 3D.</p>
            <button type="button" onClick={onClose} className="mt-5 h-12 w-full rounded-full bg-brand font-semibold text-white">Seguir en 3D</button>
          </>
        ) : (
          <>
            <h2 id="cam-title" className="mt-3 font-display text-xl font-semibold text-brand-dark">
              {step === "ready" ? "Todo listo" : "Usaremos la cámara de tu teléfono"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/85">
              {step === "ready"
                ? "Apunta a la mesa, mueve el teléfono despacio y toca para colocar el platillo."
                : <>Para colocar el platillo sobre tu mesa. Solo se usa mientras ves el platillo: <strong>no grabamos ni guardamos imágenes</strong>. {WHO_OPENS[path]}</>}
            </p>

            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line p-3">
              <span className="text-sm">
                <span className="block font-medium text-ink">{resizable ? "Tamaño ajustable" : "Tamaño real"}</span>
                <span className="block text-xs text-muted">
                  {resizable ? "Podrás agrandarlo o achicarlo con dos dedos." : "Se ve del tamaño del plato servido."}
                </span>
              </span>
              <input type="checkbox" className="peer sr-only" checked={resizable} onChange={(e) => onResizable(e.target.checked)} aria-label="Permitir ajustar el tamaño" data-testid="ar-resizable" />
              <span className="relative h-6 w-10 shrink-0 rounded-full bg-zinc-300 transition peer-checked:bg-brand after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" aria-hidden />
            </label>

            {step === "ready" ? (
              <button type="button" onClick={onPlace} disabled={!modelReady} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent font-semibold text-brand-dark disabled:opacity-60" data-testid="camera-place">
                <IconAR className="h-5 w-5" /> {modelReady ? "Colocar en mi mesa" : "Preparando el modelo…"}
              </button>
            ) : (
              <button type="button" onClick={onAllow} disabled={step === "requesting"} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent font-semibold text-brand-dark disabled:opacity-60" data-testid="camera-allow">
                <IconCamera className="h-5 w-5" /> {step === "requesting" ? "Esperando permiso…" : "Permitir cámara"}
              </button>
            )}
            <button type="button" onClick={onClose} className="mt-2 h-11 w-full rounded-full text-sm font-medium text-muted" data-testid="camera-later">
              Ahora no, ver en 3D
            </button>
          </>
        )}
      </div>
    </div>
  );
}
