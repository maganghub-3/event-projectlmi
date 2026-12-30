const OPTIMIZABLE_REMOTE_HOSTS = new Set([
  "images.unsplash.com",
  "event.lmizakat.id",
]);

/**
 * Memastikan string sumber gambar aman dirender oleh `<Image>` / `<img>`
 * (path relatif diawali `/`, URL `http(s)://`, `data:image/...`, atau `blob:`).
 */
export function isValidImageSrc(src) {
  if (!src || typeof src !== "string") return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (trimmed.startsWith("data:image/") || trimmed.startsWith("blob:")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Menentukan apakah URL gambar aman dioptimalkan melalui `/_next/image`.
 * - Path lokal raster (`/images/...` selain `.svg`) → true
 * - Host eksternal yang terdaftar di `next.config.mjs` (`remotePatterns`) → true
 * - Data URI (`data:`), Blob URL (`blob:`), SVG, atau host eksternal tak terdaftar → false
 *   (tetap bisa dirender oleh `<Image unoptimized />` tanpa error runtime).
 */
export function isOptimizableImageSrc(src) {
  if (!src || typeof src !== "string") return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return false;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    // Endpoint API dinamis (mis. /api/events/[id]/poster/file?name=...) memakai query string
    // & header cache sendiri; biarkan dimuat langsung oleh browser tanpa /_next/image.
    if (trimmed.startsWith("/api/")) return false;
    const pathname = trimmed.split("?")[0].split("#")[0].toLowerCase();
    return !pathname.endsWith(".svg");
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const pathname = parsed.pathname.toLowerCase();
    if (pathname.endsWith(".svg")) return false;
    return OPTIMIZABLE_REMOTE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
