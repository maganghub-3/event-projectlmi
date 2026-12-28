"use server";

const ALLOWED_SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);

function isAllowedGoogleHost(hostname = "") {
  const host = String(hostname || "").toLowerCase();
  if (ALLOWED_SHORT_HOSTS.has(host)) return true;
  if (host === "google.com" || host === "www.google.com" || host === "maps.google.com") {
    return true;
  }
  return (
    host.endsWith(".google.com") ||
    host.endsWith(".google.co.id") ||
    host.endsWith(".goo.gl")
  );
}

function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function extractCoordsFromText(text = "") {
  const raw = String(text || "");
  if (!raw) return null;

  const patterns = [
    // Exact place pin (!3dLAT!4dLNG) lebih akurat daripada pusat kamera (@LAT,LNG)
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)(-?\d+(?:\.\d+)?)/i,
    /center=(-?\d+(?:\.\d+)?)(?:,|%2C)(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
  ];

  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (isValidLatLng(lat, lng)) {
        return { lat, lng };
      }
    }
  }

  // Format embed URL Google Maps (/maps/embed?pb=...): !2dLNG!3dLAT
  const embedMatch = raw.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);
  if (embedMatch) {
    const lng = Number(embedMatch[1]);
    const lat = Number(embedMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng };
    }
  }
  return null;
}

/**
 * Mengurai tautan singkat Google Maps (mis. https://maps.app.goo.gl/...) di sisi server
 * agar koordinat pin lokasi tepat bisa langsung diisi di form wizard acara.
 *
 * Hanya mengizinkan protokol HTTPS pada domain resmi Google Maps untuk mencegah SSRF.
 */
export async function resolveGoogleMapsShortLink(rawUrl) {
  const rawInput = String(rawUrl || "").trim();
  const iframeSrcMatch = rawInput.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const input = iframeSrcMatch ? iframeSrcMatch[1].trim() : rawInput;
  if (!input) {
    return { ok: false, error: "Tautan peta kosong." };
  }

  let parsed;
  try {
    parsed = new URL(input);
  } catch {
    return { ok: false, error: "Format tautan tidak valid." };
  }

  if (parsed.protocol !== "https:" || !isAllowedGoogleHost(parsed.hostname)) {
    return {
      ok: false,
      error: "Hanya tautan resmi Google Maps (https) yang dapat diurai otomatis.",
    };
  }

  // Jika URL sudah memuat koordinat langsung, kembalikan segera.
  const directCoords = extractCoordsFromText(parsed.toString());
  if (directCoords) {
    return {
      ok: true,
      url: parsed.toString(),
      lat: directCoords.lat,
      lng: directCoords.lng,
    };
  }

  let currentUrl = parsed.toString();
  let lastHtml = "";

  try {
    for (let hop = 0; hop < 6; hop += 1) {
      const res = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "id-ID,id;q=0.9,en;q=0.8",
        },
        signal: AbortSignal.timeout(7000),
      });

      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        const nextUrl = new URL(location, currentUrl);
        if (nextUrl.protocol !== "https:" || !isAllowedGoogleHost(nextUrl.hostname)) {
          return { ok: false, error: "Tujuan redirect bukan domain Google Maps." };
        }
        currentUrl = nextUrl.toString();
        const hopCoords = extractCoordsFromText(currentUrl);
        if (hopCoords) {
          return {
            ok: true,
            url: currentUrl,
            lat: hopCoords.lat,
            lng: hopCoords.lng,
          };
        }
        continue;
      }

      if (res.ok) {
        lastHtml = (await res.text()).slice(0, 120000);
      }
      break;
    }

    const finalUrlCoords = extractCoordsFromText(currentUrl);
    if (finalUrlCoords) {
      return {
        ok: true,
        url: currentUrl,
        lat: finalUrlCoords.lat,
        lng: finalUrlCoords.lng,
      };
    }

    const htmlCoords = extractCoordsFromText(lastHtml);
    if (htmlCoords) {
      return {
        ok: true,
        url: `https://www.google.com/maps?q=${htmlCoords.lat},${htmlCoords.lng}`,
        lat: htmlCoords.lat,
        lng: htmlCoords.lng,
      };
    }

    return {
      ok: false,
      url: currentUrl,
      error: "Koordinat tidak ditemukan pada tautan tersebut.",
    };
  } catch {
    return {
      ok: false,
      error: "Gagal menghubungi Google Maps untuk mengurai short link.",
    };
  }
}
