import { NextResponse } from "next/server";

// Membaca short link Google Maps dan mengembalikan URL tujuan yang memuat
// koordinat. Tidak ada database; hanya resolver ringan untuk wizard EO.
const ALLOWED_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "www.google.com",
  "google.com",
]);

export async function GET(request) {
  const input = new URL(request.url).searchParams.get("url") || "";

  let current;
  try {
    current = new URL(input);
  } catch {
    return NextResponse.json({ error: "URL peta tidak valid." }, { status: 400 });
  }

  if (!ALLOWED_HOSTS.has(current.hostname.toLowerCase())) {
    return NextResponse.json({ error: "Host peta tidak diizinkan." }, { status: 403 });
  }

  try {
    for (let hop = 0; hop < 4; hop += 1) {
      const response = await fetch(current.toString(), {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; LMIEvent/1.0)" },
      });
      const location = response.headers.get("location");
      if (!location) break;
      current = new URL(location, current);
      if (!ALLOWED_HOSTS.has(current.hostname.toLowerCase())) break;
    }
    return NextResponse.json({ url: current.toString() });
  } catch {
    return NextResponse.json(
      { error: "Gagal membaca tautan peta. Isi koordinat manual." },
      { status: 502 }
    );
  }
}
