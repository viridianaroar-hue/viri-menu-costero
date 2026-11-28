/**
 * Prefijo de ruta para publicar el sitio bajo un subdirectorio
 * (p. ej. GitHub Pages: /viri-menu-costero). Vacío en Vercel.
 * next/link lo aplica solo; las URLs de imágenes, modelos y decodificadores no.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBase(url: string): string;
export function withBase(url: string | undefined): string | undefined;
export function withBase(url: string | undefined) {
  if (!url || !url.startsWith("/") || url.startsWith("//")) return url;
  return `${BASE_PATH}${url}`;
}
