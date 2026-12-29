"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  Copy,
  Pencil,
  Percent,
  Plus,
  Power,
  RefreshCw,
  Search,
  Shuffle,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import notify from "@/lib/sweetalert";
import { useRequireRole } from "@/lib/useRequireRole";
import { getMyEvents } from "@/features/events/api";
import {
  createEoPromoCode,
  deleteEoPromoCode,
  getEoPromoCodes,
  updateEoPromoCode,
} from "@/features/events/eo-api";

const EMPTY_FORM = {
  eventId: "",
  kode: "",
  jenisPotongan: "PERSEN",
  nilaiPotongan: "",
  kuota: "50",
  berlakuDari: "",
  berlakuSampai: "",
  aktif: true,
};

function toDateTimeLocalValue(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return parts.replace(" ", "T");
}

function toIsoWib(localValue) {
  const raw = String(localValue || "").trim();
  if (!raw) return null;
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(raw)) return raw;
  return `${raw}:00+07:00`;
}

function formatDateShortWib(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function generateRandomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `LMI${suffix}`;
}

export default function PromoView() {
  const { user, loading: authLoading } = useRequireRole("organizer");
  const ownerId = user?.penyelenggaraId;

  const [events, setEvents] = useState([]);
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [copiedId, setCopiedId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authLoading || !ownerId) return undefined;
    let active = true;

    (async () => {
      try {
        const myEvents = await getMyEvents();
        const activeEvents = (Array.isArray(myEvents) ? myEvents : []).filter(
          (ev) => String(ev?.status || "").toUpperCase() !== "DIHAPUS"
        );
        const ownedIds = activeEvents.map((ev) => Number(ev.id)).filter(Boolean);
        const promoList = await getEoPromoCodes({ ownedEventIds: ownedIds });
        if (!active) return;
        setEvents(activeEvents);
        setPromos(promoList);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err?.message || "Gagal memuat data kode promo dari server.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, ownerId, reloadTick]);

  const filteredPromos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promos.filter((promo) => {
      const matchQuery =
        !q ||
        promo.kode.toLowerCase().includes(q) ||
        promo.eventName.toLowerCase().includes(q);
      const matchEvent =
        eventFilter === "ALL" || String(promo.eventId) === String(eventFilter);
      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && promo.aktif && promo.sisaKuota > 0) ||
        (statusFilter === "INACTIVE" && !promo.aktif) ||
        (statusFilter === "EXHAUSTED" && promo.sisaKuota <= 0);
      return matchQuery && matchEvent && matchStatus;
    });
  }, [eventFilter, promos, search, statusFilter]);

  const stats = useMemo(() => {
    const activeCount = promos.filter((p) => p.aktif && p.sisaKuota > 0).length;
    const totalUsed = promos.reduce((sum, p) => sum + Number(p.jumlahDipakai || 0), 0);
    const totalRemaining = promos.reduce((sum, p) => sum + Number(p.sisaKuota || 0), 0);
    return {
      total: promos.length,
      active: activeCount,
      used: totalUsed,
      remaining: totalRemaining,
    };
  }, [promos]);

  const openCreateModal = () => {
    if (events.length === 0) {
      notify.info("Buat acara terlebih dahulu sebelum menambahkan kode promo.");
      return;
    }
    setEditingPromo(null);
    setForm({
      ...EMPTY_FORM,
      eventId: String(events[0]?.id || ""),
    });
    setModalOpen(true);
  };

  const openEditModal = (promo) => {
    setEditingPromo(promo);
    setForm({
      eventId: String(promo.eventId || ""),
      kode: promo.kode || "",
      jenisPotongan: promo.jenisPotongan || "PERSEN",
      nilaiPotongan: String(promo.nilaiPotongan ?? ""),
      kuota: String(promo.kuota ?? "1"),
      berlakuDari: toDateTimeLocalValue(promo.berlakuDari),
      berlakuSampai: toDateTimeLocalValue(promo.berlakuSampai),
      aktif: Boolean(promo.aktif),
    });
    setModalOpen(true);
  };

  const handleCopyCode = async (promo) => {
    try {
      await navigator.clipboard.writeText(promo.kode);
      setCopiedId(promo.id);
      notify.toast(`Kode "${promo.kode}" disalin.`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === promo.id ? null : prev));
      }, 1800);
    } catch {
      notify.info(`Salin manual: ${promo.kode}`);
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const cleanCode = form.kode.trim().toUpperCase().replace(/\s+/g, "");
    const eventId = Number(form.eventId);
    const nilaiPotongan = Number(form.nilaiPotongan);
    const kuota = Number(form.kuota);

    if (!eventId) {
      notify.error("Pilih acara terlebih dahulu.");
      return;
    }
    if (cleanCode.length < 3) {
      notify.error("Kode promo minimal 3 karakter (tanpa spasi).");
      return;
    }
    if (!Number.isFinite(nilaiPotongan) || nilaiPotongan <= 0) {
      notify.error("Nilai potongan harus lebih dari 0.");
      return;
    }
    if (form.jenisPotongan === "PERSEN" && nilaiPotongan > 100) {
      notify.error("Potongan persen maksimal 100%.");
      return;
    }
    if (!Number.isInteger(kuota) || kuota <= 0) {
      notify.error("Kuota pemakaian harus bilangan bulat positif.");
      return;
    }
    if (editingPromo && kuota < editingPromo.jumlahDipakai) {
      notify.error(
        `Kuota tidak boleh kurang dari jumlah terpakai (${editingPromo.jumlahDipakai}).`
      );
      return;
    }

    const payload = {
      eventId,
      kode: cleanCode,
      jenisPotongan: form.jenisPotongan,
      nilaiPotongan,
      kuota,
      aktif: Boolean(form.aktif),
      berlakuDari: toIsoWib(form.berlakuDari),
      berlakuSampai: toIsoWib(form.berlakuSampai),
    };

    setSubmitting(true);
    try {
      if (editingPromo) {
        await updateEoPromoCode(editingPromo.id, payload);
        notify.success(`Kode promo "${cleanCode}" diperbarui.`);
      } else {
        await createEoPromoCode(payload);
        notify.success(`Kode promo "${cleanCode}" berhasil dibuat.`);
      }
      setModalOpen(false);
      setEditingPromo(null);
      setReloadTick((n) => n + 1);
    } catch (err) {
      notify.error(err?.message || "Gagal menyimpan kode promo.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (promo) => {
    setBusyId(promo.id);
    try {
      const nextActive = !promo.aktif;
      await updateEoPromoCode(promo.id, { aktif: nextActive });
      setPromos((prev) =>
        prev.map((item) =>
          item.id === promo.id ? { ...item, aktif: nextActive } : item
        )
      );
      notify.toast(
        nextActive
          ? `Kode promo "${promo.kode}" diaktifkan.`
          : `Kode promo "${promo.kode}" dinonaktifkan.`
      );
    } catch (err) {
      notify.error(err?.message || "Gagal mengubah status promo.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (promo) => {
    const confirmed = await notify.confirm({
      title: `Hapus kode "${promo.kode}"?`,
      text:
        promo.jumlahDipakai > 0
          ? "Promo yang sudah digunakan pada pesanan tidak dapat dihapus — Anda dapat menonaktifkannya sebagai gantinya."
          : "Kode promo akan dihapus permanen dan tidak bisa lagi dipakai pembeli.",
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    setBusyId(promo.id);
    try {
      await deleteEoPromoCode(promo.id);
      setPromos((prev) => prev.filter((item) => item.id !== promo.id));
      notify.success(`Kode promo "${promo.kode}" dihapus.`);
    } catch (err) {
      notify.error(err?.message || "Kode promo tidak dapat dihapus.");
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-24 animate-pulse rounded-3xl bg-white" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700 ring-1 ring-brand-200">
            Promosi &amp; Voucher
          </span>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Kode Promo Acara
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Buat diskon persen atau nominal untuk mendorong penjualan tiket dan kemitraan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={() => setReloadTick((n) => n + 1)}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Segarkan
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            rounded="xl"
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Buat Kode Promo
          </Button>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* 4 KPI */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { label: "Total Kode Promo", value: stats.total, tone: "text-slate-900" },
          { label: "Promo Aktif", value: stats.active, tone: "text-emerald-700" },
          { label: "Total Pemakaian", value: `${stats.used}x`, tone: "text-brand-700" },
          { label: "Sisa Kuota", value: stats.remaining, tone: "text-slate-900" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
          >
            <p className="text-[11px] font-bold text-slate-500">{item.label}</p>
            <p className={`mt-1 text-2xl font-black tabular-nums ${item.tone}`}>
              {item.value}
            </p>
          </div>
        ))}
      </section>

      {/* Filter */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              placeholder="Cari kode promo atau acara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 rounded-xl pl-9 text-xs"
            />
          </div>

          <Select value={eventFilter} onValueChange={setEventFilter}>
            <SelectTrigger className="h-10 w-full rounded-xl text-xs font-semibold">
              <SelectValue placeholder="Semua Acara" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Acara</SelectItem>
              {events.map((ev) => (
                <SelectItem key={ev.id} value={String(ev.id)}>
                  {ev.nama}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10 w-full rounded-xl text-xs font-semibold">
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              <SelectItem value="ACTIVE">Aktif</SelectItem>
              <SelectItem value="INACTIVE">Nonaktif</SelectItem>
              <SelectItem value="EXHAUSTED">Kuota Habis</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Daftar Promo */}
        {filteredPromos.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <Tag className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-extrabold text-slate-900">
              {promos.length === 0
                ? "Belum ada kode promo"
                : "Tidak ada kode promo yang cocok"}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
              {promos.length === 0
                ? "Buat kode diskon pertama Anda untuk menarik lebih banyak peserta saat checkout."
                : "Coba ubah kata kunci pencarian atau filter acara/status."}
            </p>
            {promos.length === 0 && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                rounded="xl"
                onClick={openCreateModal}
                className="mt-5"
              >
                + Buat Kode Promo
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredPromos.map((promo) => {
              const pctUsed = promo.kuota
                ? Math.min(100, Math.round((promo.jumlahDipakai / promo.kuota) * 100))
                : 0;
              const exhausted = promo.sisaKuota <= 0;
              const statusBadge = !promo.aktif
                ? { label: "Nonaktif", variant: "secondary" }
                : exhausted
                  ? { label: "Kuota Habis", variant: "warning" }
                  : { label: "Aktif", variant: "success" };
              const periodText =
                promo.berlakuDari || promo.berlakuSampai
                  ? `${formatDateShortWib(promo.berlakuDari) || "Sekarang"} — ${
                      formatDateShortWib(promo.berlakuSampai) || "Seterusnya"
                    }`
                  : "Berlaku selama kuota tersedia";

              return (
                <article
                  key={promo.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                    promo.aktif && !exhausted
                      ? "border-slate-200/90 bg-white shadow-2xs hover:border-brand-300"
                      : "border-slate-200/80 bg-slate-50/70"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1 font-mono text-sm font-black tracking-wider text-brand-800 ring-1 ring-brand-200/70">
                          {promo.kode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(promo)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-brand-300 hover:text-brand-700 cursor-pointer"
                          title="Salin kode promo"
                        >
                          {copiedId === promo.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-lg font-black text-slate-900">
                        Potongan {promo.discountLabel}
                      </p>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {promo.jenisPotongan === "PERSEN" ? "Diskon Persen" : "Diskon Nominal"}
                      </span>
                    </div>

                    <p className="mt-1 truncate text-xs font-bold text-brand-700">
                      {promo.eventName}
                    </p>

                    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>{periodText}</span>
                    </p>

                    {/* Progress Kuota */}
                    <div className="mt-3.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-500">Kuota terpakai</span>
                        <span className="font-extrabold text-slate-800 tabular-nums">
                          {promo.jumlahDipakai} / {promo.kuota} ({pctUsed}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${
                            exhausted ? "bg-amber-500" : "bg-brand-600"
                          }`}
                          style={{ width: `${pctUsed}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Aksi */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      rounded="lg"
                      disabled={busyId === promo.id}
                      onClick={() => handleToggleActive(promo)}
                      leftIcon={<Power className="h-3.5 w-3.5" />}
                    >
                      {promo.aktif ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      rounded="lg"
                      onClick={() => openEditModal(promo)}
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    >
                      Ubah
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      rounded="lg"
                      disabled={busyId === promo.id}
                      onClick={() => handleDelete(promo)}
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      className="ml-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      Hapus
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Buat / Edit Kode Promo */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingPromo ? "Ubah Kode Promo" : "Buat Kode Promo"}
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setModalOpen(false);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Percent className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {editingPromo ? `Ubah Promo ${editingPromo.kode}` : "Buat Kode Promo Baru"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Pembeli dapat memasukkan kode ini pada halaman Pembayaran.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="overflow-y-auto p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Acara Tujuan <span className="text-rose-500">*</span>
                </label>
                <Select
                  value={form.eventId}
                  onValueChange={(value) => setForm((prev) => ({ ...prev, eventId: value }))}
                  disabled={Boolean(editingPromo && editingPromo.jumlahDipakai > 0)}
                >
                  <SelectTrigger className="h-11 w-full rounded-xl text-xs font-semibold">
                    <SelectValue placeholder="Pilih acara" />
                  </SelectTrigger>
                  <SelectContent>
                    {events.map((ev) => (
                      <SelectItem key={ev.id} value={String(ev.id)}>
                        {ev.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {editingPromo && editingPromo.jumlahDipakai > 0 && (
                  <p className="text-[11px] text-slate-400">
                    Acara tidak dapat diubah karena kode promo sudah digunakan pada pesanan.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Kode Promo <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    value={form.kode}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        kode: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                      }))
                    }
                    placeholder="Contoh: EARLY20"
                    maxLength={40}
                    className="h-11 rounded-xl font-mono text-sm font-bold uppercase"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, kode: generateRandomCode() }))
                    }
                    leftIcon={<Shuffle className="h-3.5 w-3.5" />}
                    className="shrink-0"
                  >
                    Acak
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Jenis Potongan <span className="text-rose-500">*</span>
                  </label>
                  <Select
                    value={form.jenisPotongan}
                    onValueChange={(value) =>
                      setForm((prev) => ({ ...prev, jenisPotongan: value }))
                    }
                  >
                    <SelectTrigger className="h-11 w-full rounded-xl text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PERSEN">Persentase (%)</SelectItem>
                      <SelectItem value="NOMINAL">Nominal Tetap (Rp)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    {form.jenisPotongan === "PERSEN"
                      ? "Persentase Diskon (%)"
                      : "Nominal Diskon (Rp)"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={form.jenisPotongan === "PERSEN" ? 100 : undefined}
                    value={form.nilaiPotongan}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, nilaiPotongan: e.target.value }))
                    }
                    placeholder={form.jenisPotongan === "PERSEN" ? "Mis. 20" : "Mis. 15000"}
                    className="h-11 rounded-xl text-sm font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Kuota Pemakaian <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="number"
                  min={editingPromo ? Math.max(1, editingPromo.jumlahDipakai) : 1}
                  step={1}
                  value={form.kuota}
                  onChange={(e) => setForm((prev) => ({ ...prev, kuota: e.target.value }))}
                  placeholder="Mis. 50"
                  className="h-11 rounded-xl text-sm font-bold"
                />
                {editingPromo && (
                  <p className="text-[11px] text-slate-400">
                    Sudah digunakan {editingPromo.jumlahDipakai} kali.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Berlaku Dari <span className="text-slate-400 font-normal">(opsional)</span>
                  </label>
                  <Input
                    type="datetime-local"
                    value={form.berlakuDari}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, berlakuDari: e.target.value }))
                    }
                    className="h-11 rounded-xl text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Berlaku Sampai <span className="text-slate-400 font-normal">(opsional)</span>
                  </label>
                  <Input
                    type="datetime-local"
                    value={form.berlakuSampai}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, berlakuSampai: e.target.value }))
                    }
                    className="h-11 rounded-xl text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs cursor-pointer">
                <div>
                  <span className="font-bold text-slate-800">Aktifkan Kode Promo</span>
                  <p className="text-[11px] text-slate-500">
                    Nonaktifkan bila ingin menyimpannya terlebih dahulu.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.aktif}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, aktif: e.target.checked }))
                  }
                  className="h-4 w-4 accent-brand-700"
                />
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  rounded="xl"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  rounded="xl"
                  isLoading={submitting}
                >
                  {editingPromo ? "Simpan Perubahan" : "Simpan Kode Promo"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
