// Pembangun data tren pencarian secara dinamis dari acara aktif.
// Hanya menampilkan kategori/tag yang benar-benar memiliki acara aktif (> 0)
// agar pengguna tidak pernah diarahkan ke hasil pencarian kosong.

const CATEGORY_META = {
  musik: { label: "Musik & Konser", icon: "musik" },
  festival: { label: "Festival & Kuliner", icon: "festival" },
  workshop: { label: "Workshop & Kelas", icon: "workshop" },
  seni: { label: "Seni & Pameran", icon: "seni" },
  olahraga: { label: "Olahraga & Komunitas", icon: "olahraga" },
  presale: { label: "Presale", icon: "presale" },
};

function popularityScore(event) {
  const numericAttendees = Number(
    String(event.attendeesCount || "0").replace(/\D/g, "")
  );
  const ticketSold = (event.ticketTypes || []).reduce(
    (sum, ticket) => sum + Number(ticket.sold || 0),
    0
  );
  return Math.max(1, numericAttendees, ticketSold);
}

/**
 * Menghasilkan maksimal 6 item tren dari daftar acara aktif:
 * - Mengutamakan kategori dan tag dengan skor popularitas tertinggi.
 * - Tidak pernah mengembalikan item dengan jumlah acara 0.
 *
 * @param {Array} events
 * @param {number} [limit=6]
 * @returns {Array<{ id: string, type: "category"|"query", value: string, label: string, count: number, icon: string }>}
 */
export function buildTrendingItems(events = [], limit = 6) {
  if (!Array.isArray(events) || events.length === 0) return [];

  const categoryMap = new Map();
  const tagMap = new Map();
  const cityMap = new Map();

  for (const evt of events) {
    const score = popularityScore(evt);

    // 1. Kategori aktif
    const catKey = evt.categoryKey;
    if (catKey && catKey !== "all") {
      const meta = CATEGORY_META[catKey] || {
        label: evt.category || catKey,
        icon: catKey,
      };
      const prev = categoryMap.get(catKey) || {
        id: `cat-${catKey}`,
        type: "category",
        value: catKey,
        label: meta.label,
        icon: meta.icon,
        count: 0,
        score: 0,
      };
      prev.count += 1;
      prev.score += score;
      categoryMap.set(catKey, prev);
    }

    // 2. Tag aktif (bila ada pada event)
    const rawTags = Array.isArray(evt.tags) ? evt.tags : [];
    for (const rawTag of rawTags) {
      const clean = String(rawTag || "").trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const prev = tagMap.get(key) || {
        id: `tag-${key}`,
        type: "query",
        value: clean,
        label: clean.charAt(0).toUpperCase() + clean.slice(1),
        icon: "tag",
        count: 0,
        score: 0,
      };
      prev.count += 1;
      prev.score += score;
      tagMap.set(key, prev);
    }

    // 3. Kota populer sebagai pelengkap jika kategori & tag masih sedikit
    const city = String(evt.city || "").trim();
    if (city) {
      const key = city.toLowerCase();
      const prev = cityMap.get(key) || {
        id: `city-${key}`,
        type: "query",
        value: city,
        label: city,
        icon: "city",
        count: 0,
        score: 0,
      };
      prev.count += 1;
      prev.score += score;
      cityMap.set(key, prev);
    }
  }

  const byRank = (a, b) => b.score - a.score || b.count - a.count;
  const categories = [...categoryMap.values()].sort(byRank);
  const tags = [...tagMap.values()].sort(byRank);
  const cities = [...cityMap.values()].sort(byRank);

  const seenLabels = new Set();
  const result = [];

  for (const candidate of [...categories, ...tags, ...cities]) {
    if (candidate.count <= 0) continue;
    const norm = candidate.label.toLowerCase();
    if (seenLabels.has(norm)) continue;
    seenLabels.add(norm);
    result.push({
      id: candidate.id,
      type: candidate.type,
      value: candidate.value,
      label: candidate.label,
      count: candidate.count,
      icon: candidate.icon,
    });
    if (result.length >= limit) break;
  }

  return result;
}
