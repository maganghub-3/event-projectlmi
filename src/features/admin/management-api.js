import { authFetch } from "../../lib/authClient.js";
import { buildEventSlug, formatEventDateRange } from "../events/api.js";

function formatShortDateWib(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function fetchJsonSafe(url, options = {}) {
  const res = await authFetch(url, { cache: "no-store", ...options });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

/* ========================= BIAYA PLATFORM ========================= */

export async function getPlatformFees() {
  const { ok, json } = await fetchJsonSafe("/api/biaya-platform");
  if (!ok) {
    throw new Error(json?.error || "Gagal mengambil daftar biaya platform.");
  }
  const items = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];
  return items.map((item) => ({
    id: item.id,
    nama: item.nama || "Biaya Layanan",
    nilaiBiaya: Number(item.nilaiBiaya ?? item.nominal ?? 0),
    aktif: Boolean(item.aktif),
    dibuatPada: formatShortDateWib(item.dibuatPada),
  }));
}

export async function createPlatformFee({ nama, nilaiBiaya, aktif = true }) {
  const { ok, json } = await fetchJsonSafe("/api/biaya-platform", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nama: String(nama || "").trim(),
      nilaiBiaya: Number(nilaiBiaya),
      aktif: Boolean(aktif),
    }),
  });
  if (!ok) {
    throw new Error(json?.error || "Gagal menambahkan biaya platform.");
  }
  return json;
}

export async function updatePlatformFee(id, patch) {
  const { ok, json } = await fetchJsonSafe(
    `/api/biaya-platform/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal memperbarui biaya platform.");
  }
  return json;
}

export async function deactivatePlatformFee(id) {
  const { ok, json } = await fetchJsonSafe(
    `/api/biaya-platform/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal menonaktifkan biaya platform.");
  }
  return json;
}

/* ==================== KATEGORI & SUB-KATEGORI EVENT ==================== */

export function slugifyCategoryId(label = "") {
  return String(label || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

export async function getEventCategories() {
  const { ok, json } = await fetchJsonSafe("/api/kategori-event");
  if (!ok) {
    throw new Error(json?.error || "Gagal mengambil daftar kategori event.");
  }
  const items = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];
  return items.map((cat) => ({
    id: cat.id,
    label: cat.label || cat.id,
    subKategori: Array.isArray(cat.subKategori) ? cat.subKategori : [],
  }));
}

export async function createEventCategory({ id, label }) {
  const { ok, json } = await fetchJsonSafe("/api/kategori-event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: String(id || "").trim(),
      label: String(label || "").trim(),
    }),
  });
  if (!ok) {
    throw new Error(json?.error || "Gagal membuat kategori event.");
  }
  return json;
}

export async function updateEventCategory(id, { label }) {
  const { ok, json } = await fetchJsonSafe(
    `/api/kategori-event/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: String(label || "").trim() }),
    }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal memperbarui kategori event.");
  }
  return json;
}

export async function deleteEventCategory(id) {
  const { ok, json } = await fetchJsonSafe(
    `/api/kategori-event/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal menghapus kategori event.");
  }
  return json;
}

export async function createEventSubCategory(categoryId, { label }) {
  const { ok, json } = await fetchJsonSafe(
    `/api/kategori-event/${encodeURIComponent(categoryId)}/sub-kategori`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: String(label || "").trim() }),
    }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal menambahkan sub-kategori.");
  }
  return json;
}

export async function updateEventSubCategory(subId, { label }) {
  const { ok, json } = await fetchJsonSafe(
    `/api/kategori-event/sub-kategori/${encodeURIComponent(subId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: String(label || "").trim() }),
    }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal memperbarui sub-kategori.");
  }
  return json;
}

export async function deleteEventSubCategory(subId) {
  const { ok, json } = await fetchJsonSafe(
    `/api/kategori-event/sub-kategori/${encodeURIComponent(subId)}`,
    { method: "DELETE" }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal menghapus sub-kategori.");
  }
  return json;
}

/* ========================= EVENT MONITORING ========================= */

export function mapApiEventsToAdminRows(
  events = [],
  { organizerById = new Map(), ticketsByEventId = new Map(), orders = [] } = {}
) {
  if (!Array.isArray(events)) return [];

  const statsByEventId = new Map();
  for (const order of Array.isArray(orders) ? orders : []) {
    if (String(order?.status || "").toUpperCase() !== "DIBAYAR") continue;
    const eid = Number(order.eventId ?? order.event?.id);
    if (!Number.isInteger(eid)) continue;
    const prev = statsByEventId.get(eid) || { sold: 0, revenue: 0, infaq: 0 };
    const items = Array.isArray(order.item) ? order.item : [];
    const qty = items.reduce(
      (sum, it) =>
        sum + Number(it?.jumlah || 0) * Math.max(1, Number(it?.paketBundling?.jumlah || 1)),
      0
    );
    prev.sold += qty;
    prev.revenue += Math.max(
      0,
      Number(order.subtotal ?? order.total ?? 0) - Number(order.potongan || 0)
    );
    prev.infaq += Number(order.donasi || 0);
    statsByEventId.set(eid, prev);
  }

  return events.map((ev) => {
    const eid = Number(ev.id);
    const categories = ticketsByEventId.get(eid) || [];
    const ticketQuota = categories.reduce((sum, kt) => sum + Number(kt.kuota || 0), 0);
    const capacity =
      ev.capacity != null && Number(ev.capacity) > 0
        ? Number(ev.capacity)
        : ticketQuota;
    const sales = statsByEventId.get(eid) || { sold: 0, revenue: 0, infaq: 0 };
    const rawStatus = String(ev.status || "DRAFT").toUpperCase();

    return {
      id: eid,
      slug: buildEventSlug(ev),
      title: ev.nama || "Acara tanpa judul",
      poster: ev.poster || "",
      organizerId: ev.penyelenggaraId ?? null,
      organizerName:
        organizerById.get(Number(ev.penyelenggaraId)) || "Penyelenggara",
      category: ev.kategoriEvent?.label || "Acara",
      subCategory: ev.subKategoriEvent?.label || "",
      format: String(ev.format || "OFFLINE").toUpperCase(),
      city: ev.kota || (String(ev.format || "").toUpperCase() === "ONLINE" ? "Online" : "-"),
      venue: ev.lokasi || "-",
      date: formatEventDateRange({
        startAt: ev.mulaiPada,
        endAt: ev.selesaiPada,
        timezone: ev.timezone || "Asia/Jakarta",
      }),
      capacity,
      sold: sales.sold,
      revenue: sales.revenue,
      infaqCollected: sales.infaq,
      ticketCategoryCount: categories.length,
      visibilitas: String(ev.visibilitas || "PUBLIK").toUpperCase(),
      status: rawStatus,
      createdAt: formatShortDateWib(ev.dibuatPada),
    };
  });
}

export async function getAdminEventsData() {
  const [eventsRes, orgRes, kategoriTiketRes, pesananRes] = await Promise.all([
    fetchJsonSafe("/api/events"),
    fetchJsonSafe("/api/penyelenggara?limit=100"),
    fetchJsonSafe("/api/kategori-tiket"),
    fetchJsonSafe("/api/pesanan?page=1&limit=100"),
  ]);

  if (!eventsRes.ok) {
    throw new Error(eventsRes.json?.error || "Gagal memuat daftar event dari server.");
  }

  const rawEvents = Array.isArray(eventsRes.json)
    ? eventsRes.json
    : Array.isArray(eventsRes.json?.data)
      ? eventsRes.json.data
      : [];
  const rawOrgs = Array.isArray(orgRes.json?.data)
    ? orgRes.json.data
    : Array.isArray(orgRes.json)
      ? orgRes.json
      : [];
  const rawTicketCats = Array.isArray(kategoriTiketRes.json)
    ? kategoriTiketRes.json
    : Array.isArray(kategoriTiketRes.json?.data)
      ? kategoriTiketRes.json.data
      : [];
  const rawOrders = Array.isArray(pesananRes.json?.data) ? pesananRes.json.data : [];

  const organizerById = new Map(
    rawOrgs.map((org) => [Number(org.id), org.nama || "Penyelenggara"])
  );
  const ticketsByEventId = new Map();
  for (const kt of rawTicketCats) {
    const eid = Number(kt?.eventId ?? kt?.event?.id);
    if (!Number.isInteger(eid)) continue;
    const list = ticketsByEventId.get(eid) || [];
    list.push(kt);
    ticketsByEventId.set(eid, list);
  }

  return mapApiEventsToAdminRows(rawEvents, {
    organizerById,
    ticketsByEventId,
    orders: rawOrders,
  });
}

/* ==================== PENGGUNA (AKUN ADMIN EO) ==================== */

export function mapApiAdminEventUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.nama || "Admin EO",
    email: u.email || "-",
    phone: u.noHp || "-",
    city: u.kota || u.penyelenggara?.kota || "-",
    role: String(u.peran || "ADMIN_EVENT").toUpperCase(),
    status: String(u.status || "AKTIF").toUpperCase(),
    penyelenggaraId: u.penyelenggaraId ?? u.penyelenggara?.id ?? null,
    organizerName: u.penyelenggara?.nama || "-",
    organizerStatus: u.penyelenggara?.status || "-",
    joinedAt: formatShortDateWib(u.dibuatPada),
  };
}

export async function getAdminEoUsers() {
  const { ok, json } = await fetchJsonSafe("/api/admin-event");
  if (!ok) {
    throw new Error(json?.error || "Gagal memuat daftar akun Admin EO.");
  }
  const list = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
      ? json.data
      : [];
  return list.map(mapApiAdminEventUser).filter(Boolean);
}

export async function updateAdminEoUserStatus(id, status) {
  const { ok, json } = await fetchJsonSafe(
    `/api/admin-event/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal memperbarui status akun pengguna.");
  }
  return json;
}

export async function deleteAdminEoUser(id) {
  const { ok, json } = await fetchJsonSafe(
    `/api/admin-event/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
  if (!ok) {
    throw new Error(json?.error || "Gagal menghapus akun pengguna.");
  }
  return json;
}
