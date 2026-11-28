"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconAR, IconCube, IconInfo, IconPhoto, IconRotate } from "@/components/icons";
import { withBase } from "@/lib/base-path";
import {
  AR_HELP, cameraPermission, detectArPath, hasCameraConsent, rememberCameraConsent, requestCamera, type ArPath,
} from "./ar-support";
import { CameraConsentSheet, type ConsentStep } from "./CameraConsentSheet";
import { VIEWS, ViewerControls } from "./ViewerControls";

type ModelViewerElement = HTMLElement & {
  canActivateAR: boolean;
  activateAR(): Promise<void>;
  zoom(keyPresses: number): void;
  cameraOrbit: string;
  fieldOfView: string;
  cameraTarget: string;
  arScale: string;
  resetTurntableRotation(theta?: number): void;
};

let libPromise: Promise<unknown> | null = null;
/** Carga diferida de model-viewer (~290 KB gzip) con decodificadores servidos localmente. */
export function loadModelViewer() {
  if (!libPromise) {
    const w = self as unknown as { ModelViewerElement?: Record<string, string> };
    w.ModelViewerElement = { ...(w.ModelViewerElement ?? {}), dracoDecoderLocation: withBase("/vendor/draco/") };
    libPromise = import("@google/model-viewer").catch((e) => {
      libPromise = null;
      throw e;
    });
  }
  return libPromise;
}

const DRACO_FILES = ["/vendor/draco/draco_wasm_wrapper.js", "/vendor/draco/draco_decoder.wasm"];
const warmed = new Set<string>();

/** ¿Conviene gastar datos en precargar? No con «ahorro de datos» ni en 2G/3G. */
function canPrefetchHeavy(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (!c) return true; // iOS/Safari no expone la API: se asume Wi‑Fi o 4G del restaurante
  return !c.saveData && !["slow-2g", "2g", "3g"].includes(c.effectiveType ?? "");
}

/**
 * Llena la caché HTTP en segundo plano para que, al tocar «3D», solo quede decodificar.
 * Sin esto, modelo → contenedor Draco → decodificador se descargan en cadena tras el toque.
 */
function prefetch(url: string) {
  if (warmed.has(url)) return;
  warmed.add(url);
  fetch(url, { priority: "low", credentials: "omit" } as RequestInit).catch(() => warmed.delete(url));
}

const AUTO_ROTATE_MS = 30_000; // tras ~1 vuelta se detiene: el visor deja de renderizar y ahorra batería

type Phase = "poster" | "loading" | "ready" | "error";

export function DishViewer({
  glbUrl,
  usdzUrl,
  name,
  poster,
  steam = false,
  available = true,
}: {
  glbUrl: string;
  usdzUrl?: string;
  name: string;
  poster: React.ReactNode;
  steam?: boolean;
  available?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("poster");
  const [progress, setProgress] = useState(0);
  const [arPath, setArPath] = useState<ArPath | null>(null);
  const [canAR, setCanAR] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPhoto, setShowPhoto] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState(0);
  const [rotating, setRotating] = useState(true);
  const [consent, setConsent] = useState<ConsentStep | null>(null);
  const [resizable, setResizable] = useState(false);
  const mv = useRef<ModelViewerElement | null>(null);
  const rotateTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(rotateTimer.current), []);

  // Detección AR y precarga (ver comentarios en prefetch/canPrefetchHeavy).
  useEffect(() => {
    detectArPath().then(setArPath);
    const events = ["pointerdown", "touchstart", "scroll", "keydown"] as const;
    const warm = () => {
      events.forEach((e) => window.removeEventListener(e, warm));
      void loadModelViewer().catch(() => {});
      DRACO_FILES.forEach((f) => prefetch(withBase(f))); // ~75 KB, compartidos por todos los platillos
      if (canPrefetchHeavy()) prefetch(withBase(glbUrl));
    };
    events.forEach((e) => window.addEventListener(e, warm, { once: true, passive: true }));
    // Con el navegador libre solo descarga (sin ejecutar) decodificador y modelo: no cuesta CPU.
    const prefetchAssets = () => {
      DRACO_FILES.forEach((f) => prefetch(withBase(f)));
      if (canPrefetchHeavy()) prefetch(withBase(glbUrl));
    };
    const idle = "requestIdleCallback" in window
      ? window.requestIdleCallback(prefetchAssets, { timeout: 4000 })
      : (window as Window).setTimeout(prefetchAssets, 2500);
    return () => {
      events.forEach((e) => window.removeEventListener(e, warm));
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      else (window as Window).clearTimeout(idle);
    };
  }, [glbUrl]);

  // Pantalla completa: bloquear el scroll de fondo y cerrar con Escape.
  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  const load = useCallback(async () => {
    setNotice(null);
    setShowPhoto(false);
    setPhase((p) => (p === "ready" ? p : "loading"));
    try {
      await loadModelViewer();
    } catch {
      setPhase("error");
    }
  }, []);

  const attach = useCallback((el: ModelViewerElement | null) => {
    mv.current = el;
  }, []);

  useEffect(() => {
    const el = mv.current;
    if (!el || phase === "poster") return;
    const onProgress = (e: Event) => setProgress((e as CustomEvent<{ totalProgress: number }>).detail.totalProgress);
    const onLoad = () => {
      setPhase("ready");
      setCanAR(el.canActivateAR);
      window.clearTimeout(rotateTimer.current);
      // Tras ~1 vuelta deja de girar: el visor deja de renderizar y ahorra batería.
      rotateTimer.current = window.setTimeout(() => setRotating(false), AUTO_ROTATE_MS);
    };
    const onError = () => setPhase("error");
    const onArStatus = (e: Event) => {
      if ((e as CustomEvent<{ status: string }>).detail.status === "failed") {
        setNotice("No se pudo iniciar la vista en tu mesa. Toca «Ver en mi mesa» para intentarlo de nuevo o explora el platillo en 3D.");
      }
    };
    el.addEventListener("progress", onProgress);
    el.addEventListener("load", onLoad);
    el.addEventListener("error", onError);
    el.addEventListener("ar-status", onArStatus);
    return () => {
      el.removeEventListener("progress", onProgress);
      el.removeEventListener("load", onLoad);
      el.removeEventListener("error", onError);
      el.removeEventListener("ar-status", onArStatus);
    };
  }, [phase]);

  // ── Realidad aumentada con permiso de cámara explícito ──
  const openAR = useCallback(async () => {
    void load();
    if (!arPath || arPath === "none") {
      setNotice(AR_HELP.none);
      return;
    }
    if (arPath === "webxr") {
      const state = await cameraPermission();
      setConsent(state === "denied" ? "denied" : state === "granted" ? "ready" : "ask");
    } else {
      setConsent(hasCameraConsent() ? "ready" : "ask");
    }
  }, [arPath, load]);

  const place = useCallback(() => {
    const el = mv.current;
    setConsent(null);
    if (!el || !el.canActivateAR) {
      setNotice(AR_HELP.none);
      return;
    }
    el.arScale = resizable ? "auto" : "fixed";
    el.activateAR().catch(() => setNotice("No se pudo abrir la cámara. Toca «Ver en mi mesa» para intentarlo de nuevo."));
  }, [resizable]);

  const allowCamera = useCallback(async () => {
    if (arPath === "webxr") {
      setConsent("requesting");
      const r = await requestCamera();
      if (r === "granted") {
        rememberCameraConsent();
        setConsent("ready"); // nuevo toque = nuevo gesto del usuario, necesario para abrir la sesión AR
      } else {
        setConsent(r);
      }
      return;
    }
    // Quick Look / Scene Viewer: la app nativa abre la cámara y pide su propio permiso.
    rememberCameraConsent();
    if (phase === "ready") place();
    else setConsent("ready");
  }, [arPath, phase, place]);

  // ── Controles del visor ──
  const zoom = (dir: 1 | -1) => mv.current?.zoom(dir * 3);
  const nextView = () => {
    const next = (view + 1) % VIEWS.length;
    setView(next);
    setRotating(false);
    if (mv.current) mv.current.cameraOrbit = VIEWS[next].orbit;
  };
  const reset = () => {
    const el = mv.current;
    setView(0);
    if (!el) return;
    el.cameraOrbit = VIEWS[0].orbit;
    el.cameraTarget = "auto";
    el.fieldOfView = "auto";
    el.resetTurntableRotation?.(0);
  };

  const mounted = phase !== "poster";
  const arLikely = arPath !== null && arPath !== "none";

  return (
    <div>
      <div
        className={
          expanded
            ? "fixed inset-0 z-40 bg-[radial-gradient(90%_80%_at_50%_40%,#ffffff_0%,var(--surface)_70%,#e9e4d8_100%)]"
            : "relative aspect-square max-h-[62vh] w-full overflow-hidden bg-[radial-gradient(90%_80%_at_50%_40%,#ffffff_0%,var(--surface)_70%,#e9e4d8_100%)] md:aspect-[4/3] md:rounded-3xl"
        }
        data-testid="viewer-stage"
      >
        {(!mounted || showPhoto) && <div className="absolute inset-0">{poster}</div>}

        {mounted && (
          <div className={`absolute inset-0 transition-opacity duration-500 ${showPhoto ? "opacity-0" : phase === "ready" ? "opacity-100" : "opacity-0"}`}>
            <model-viewer
              ref={attach as unknown as React.Ref<HTMLElement>}
              loading="eager"
              reveal="auto"
              src={withBase(glbUrl)}
              ios-src={withBase(usdzUrl)}
              alt={`Modelo 3D de ${name}`}
              camera-controls=""
              touch-action={expanded ? "none" : "pan-y"}
              ar
              ar-modes="webxr scene-viewer quick-look"
              ar-scale="fixed"
              ar-placement="floor"
              camera-orbit={VIEWS[0].orbit}
              min-camera-orbit="auto 5deg auto"
              max-camera-orbit="auto 88deg auto"
              min-field-of-view="12deg"
              shadow-intensity="1"
              shadow-softness="0.85"
              exposure="1.05"
              environment-image="neutral"
              tone-mapping="neutral"
              interaction-prompt="none"
              auto-rotate={rotating ? "" : undefined}
              auto-rotate-delay="2500"
              rotation-per-second="12deg"
              data-testid="model-viewer"
            >
              {/* Botón AR propio (con permiso de cámara): se oculta el de model-viewer. */}
              <span slot="ar-button" hidden />
              <div slot="progress-bar" />
            </model-viewer>
            {steam && phase === "ready" && (
              <div className="steam" aria-hidden>
                <span />
                <span />
                <span />
              </div>
            )}
          </div>
        )}

        {phase === "loading" && (
          <div className="absolute inset-x-0 bottom-0 p-5" role="status" aria-live="polite">
            <div className="mx-auto max-w-xs rounded-2xl bg-white/90 p-3 text-center text-xs text-muted shadow backdrop-blur">
              Cargando modelo 3D… {Math.round(progress * 100)}%
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.max(5, progress * 100)}%` }} />
              </div>
            </div>
          </div>
        )}

        {phase === "error" && (
          <div className="absolute inset-0 grid place-items-center bg-surface/90 p-6 text-center">
            <div>
              <p className="text-sm text-ink">No pudimos cargar el modelo 3D. Revisa tu conexión.</p>
              <button onClick={() => load()} className="mt-3 rounded-full bg-brand px-4 py-2 text-sm text-white">
                Reintentar
              </button>
            </div>
          </div>
        )}

        {phase === "ready" && !showPhoto && (
          <>
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/80 px-3 py-1 text-[0.7rem] text-muted backdrop-blur">
              <IconRotate className="mr-1 inline h-3.5 w-3.5" /> Arrastra para girar · pellizca para acercar
            </div>
            <ViewerControls
              view={view}
              rotating={rotating}
              expanded={expanded}
              onZoom={zoom}
              onView={nextView}
              onToggleRotate={() => {
                window.clearTimeout(rotateTimer.current);
                setRotating((r) => !r);
              }}
              onReset={reset}
              onToggleExpand={() => setExpanded((v) => !v)}
            />
            {canAR && (
              <button
                type="button"
                onClick={openAR}
                className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-brand-dark shadow-lg"
                data-testid="btn-ar-viewer"
              >
                <IconAR className="h-5 w-5" /> Ver en mi mesa
              </button>
            )}
          </>
        )}

        {mounted && phase === "ready" && !expanded && (
          <button
            type="button"
            onClick={() => setShowPhoto((v) => !v)}
            className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-white/85 text-brand shadow backdrop-blur"
            aria-label={showPhoto ? "Ver modelo 3D" : "Ver foto"}
          >
            {showPhoto ? <IconCube className="h-4.5 w-4.5" /> : <IconPhoto className="h-4.5 w-4.5" />}
          </button>
        )}
      </div>

      {consent && arPath && arPath !== "none" && (
        <CameraConsentSheet
          path={arPath}
          step={consent}
          modelReady={phase === "ready"}
          resizable={resizable}
          onResizable={setResizable}
          onAllow={allowCamera}
          onPlace={place}
          onClose={() => setConsent(null)}
        />
      )}

      {/* Acciones */}
      <div className="mx-auto max-w-3xl px-4 pt-4">
        {phase === "poster" && (
          <div className="flex gap-2.5">
            {arLikely && (
              <button
                type="button"
                onClick={openAR}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-accent font-semibold text-brand-dark shadow-[0_6px_20px_-8px_rgba(201,162,39,.9)] transition active:scale-[.98]"
                data-testid="btn-ar"
              >
                <IconAR className="h-5 w-5" /> Ver en mi mesa
              </button>
            )}
            <button
              type="button"
              onClick={() => load()}
              className={`inline-flex h-12 items-center justify-center gap-2 rounded-full font-semibold transition active:scale-[.98] ${arLikely ? "border border-brand/25 bg-white px-5 text-brand" : "flex-1 bg-brand text-white"}`}
              data-testid="btn-3d"
            >
              <IconCube className="h-5 w-5" /> {arLikely ? "3D" : "Explorar en 3D"}
            </button>
          </div>
        )}
        {(notice || (phase === "poster" && arPath === "none")) && (
          <p className="mt-3 flex gap-2 rounded-xl bg-brand/6 p-3 text-[0.8rem] leading-relaxed text-brand-dark" role="status">
            <IconInfo className="mt-0.5 h-4 w-4 shrink-0" />
            {notice ?? AR_HELP.none}
          </p>
        )}
        {phase === "poster" && arPath !== "none" && (
          // Espacio reservado: evita que el contenido salte cuando termina la detección AR.
          <p className="mt-2 min-h-[2.75em] text-center text-[0.72rem] leading-snug text-muted">{arPath ? AR_HELP[arPath] : ""}</p>
        )}
        {phase === "ready" && canAR === false && !notice && (
          <p className="mt-3 text-center text-[0.75rem] text-muted">Este dispositivo no admite la vista en tu mesa; disfruta el modelo en 3D.</p>
        )}
        {!available && (
          <p className="mt-3 text-center text-[0.8rem] font-medium text-ink">Este platillo está agotado por hoy.</p>
        )}
      </div>
    </div>
  );
}
