"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import { formatRupiah } from "@/data/admin-dashboard-store";
import {
  createEventCategory,
  createEventSubCategory,
  createPlatformFee,
  deactivatePlatformFee,
  deleteEventCategory,
  deleteEventSubCategory,
  getEventCategories,
  getPlatformFees,
  slugifyCategoryId,
  updateEventCategory,
  updateEventSubCategory,
  updatePlatformFee,
} from "@/features/admin/management-api";

function AdminSettingsContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "kategori" ? "kategori" : "biaya";

  const [tab, setTab] = useState(initialTab);
  const [reloadTick, setReloadTick] = useState(1);
  const [busyKey, setBusyKey] = useState("");

  // State form tambah/ubah biaya platform
  const [feeName, setFeeName] = useState("");
  const [feeValue, setFeeValue] = useState("");
  const [feeActive, setFeeActive] = useState(true);
  const [editingFeeId, setEditingFeeId] = useState(null);

  // State form kategori & sub-kategori event
  const [catLabel, setCatLabel] = useState("");
  const [catId, setCatId] = useState("");
  const [catIdTouched, setCatIdTouched] = useState(false);
  const [subInputs, setSubInputs] = useState({});

  const [state, setState] = useState({
    loadedTick: 0,
    fees: [],
    categories: [],
    error: "",
  });

  useEffect(() => {
    let active = true;
    Promise.all([getPlatformFees(), getEventCategories()])
      .then(([fees, categories]) => {
        if (!active) return;
        setState({
          loadedTick: reloadTick,
          fees,
          categories,
          error: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loadedTick: reloadTick,
          error: err?.message || "Gagal memuat pengaturan platform dari server.",
        }));
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const loading = state.loadedTick !== reloadTick;
  const activeFee = state.fees.find((f) => f.aktif) || null;

  /* ---------------------- HANDLER BIAYA PLATFORM ---------------------- */

  const resetFeeForm = () => {
    setEditingFeeId(null);
    setFeeName("");
    setFeeValue("");
    setFeeActive(true);
  };

  const handleStartEditFee = (fee) => {
    setEditingFeeId(fee.id);
    setFeeName(fee.nama);
    setFeeValue(String(fee.nilaiBiaya));
    setFeeActive(fee.aktif);
  };

  const handleSubmitFee = async (e) => {
    e.preventDefault();
    const cleanName = feeName.trim();
    const numVal = Number(feeValue);
    if (!cleanName) {
      notify.error("Nama biaya layanan wajib diisi.");
      return;
    }
    if (!Number.isFinite(numVal) || numVal < 0) {
      notify.error("Nilai biaya harus berupa angka 0 atau lebih.");
      return;
    }

    setBusyKey("fee-submit");
    try {
      if (editingFeeId) {
        await updatePlatformFee(editingFeeId, {
          nama: cleanName,
          nilaiBiaya: numVal,
          aktif: feeActive,
        });
        notify.success(`Biaya platform "${cleanName}" berhasil diperbarui.`);
      } else {
        await createPlatformFee({
          nama: cleanName,
          nilaiBiaya: numVal,
          aktif: feeActive,
        });
        notify.success(`Biaya platform "${cleanName}" berhasil ditambahkan.`);
      }
      resetFeeForm();
      setReloadTick((n) => n + 1);
    } catch (err) {
      notify.error(err?.message || "Gagal menyimpan biaya platform.");
    } finally {
      setBusyKey("");
    }
  };

  const handleActivateFee = async (fee) => {
    const confirmed = await notify.confirm({
      title: "Aktifkan Tarif Ini?",
      text: `"${fee.nama}" (${formatRupiah(fee.nilaiBiaya)}) akan dijadikan tarif aktif. Tarif aktif sebelumnya otomatis dinonaktifkan.`,
      confirmText: "Ya, Aktifkan",
      cancelText: "Batal",
    });
    if (!confirmed) return;

    setBusyKey(`fee-${fee.id}`);
    try {
      await updatePlatformFee(fee.id, { aktif: true });
      setReloadTick((n) => n + 1);
      notify.success(`"${fee.nama}" sekarang menjadi biaya platform aktif.`);
    } catch (err) {
      notify.error(err?.message || "Gagal mengaktifkan biaya platform.");
    } finally {
      setBusyKey("");
    }
  };

  const handleDeactivateFee = async (fee) => {
    const confirmed = await notify.confirm({
      title: "Nonaktifkan Biaya Platform?",
      text: `"${fee.nama}" akan dinonaktifkan dari perhitungan transaksi baru.`,
      confirmText: "Nonaktifkan",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    setBusyKey(`fee-${fee.id}`);
    try {
      await deactivatePlatformFee(fee.id);
      setReloadTick((n) => n + 1);
      notify.toast(`"${fee.nama}" telah dinonaktifkan.`);
    } catch (err) {
      notify.error(err?.message || "Gagal menonaktifkan biaya platform.");
    } finally {
      setBusyKey("");
    }
  };

  /* -------------------- HANDLER KATEGORI & SUB-KATEGORI -------------------- */

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    const cleanLabel = catLabel.trim();
    const cleanId = slugifyCategoryId(catId || cleanLabel);
    if (!cleanLabel || !cleanId) {
      notify.error("Nama kategori dan ID slug wajib diisi.");
      return;
    }

    setBusyKey("cat-create");
    try {
      await createEventCategory({ id: cleanId, label: cleanLabel });
      setCatLabel("");
      setCatId("");
      setCatIdTouched(false);
      setReloadTick((n) => n + 1);
      notify.success(`Kategori "${cleanLabel}" berhasil ditambahkan.`);
    } catch (err) {
      notify.error(err?.message || "Gagal membuat kategori event.");
    } finally {
      setBusyKey("");
    }
  };

  const handleRenameCategory = async (cat) => {
    const nextLabel = window.prompt("Ubah nama kategori event:", cat.label);
    if (!nextLabel || nextLabel.trim() === cat.label) return;

    setBusyKey(`cat-${cat.id}`);
    try {
      await updateEventCategory(cat.id, { label: nextLabel.trim() });
      setReloadTick((n) => n + 1);
      notify.success(`Kategori diperbarui menjadi "${nextLabel.trim()}".`);
    } catch (err) {
      notify.error(err?.message || "Gagal memperbarui nama kategori.");
    } finally {
      setBusyKey("");
    }
  };

  const handleDeleteCategory = async (cat) => {
    const confirmed = await notify.confirm({
      title: "Hapus Kategori Event?",
      text: `Kategori "${cat.label}" beserta ${cat.subKategori.length} sub-kategorinya akan dihapus permanen.`,
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    setBusyKey(`cat-${cat.id}`);
    try {
      await deleteEventCategory(cat.id);
      setReloadTick((n) => n + 1);
      notify.toast(`Kategori "${cat.label}" dihapus.`);
    } catch (err) {
      notify.error(err?.message || "Gagal menghapus kategori event.");
    } finally {
      setBusyKey("");
    }
  };

  const handleAddSubCategory = async (cat) => {
    const label = String(subInputs[cat.id] || "").trim();
    if (!label) {
      notify.error("Masukkan nama sub-kategori terlebih dahulu.");
      return;
    }

    setBusyKey(`sub-add-${cat.id}`);
    try {
      await createEventSubCategory(cat.id, { label });
      setSubInputs((prev) => ({ ...prev, [cat.id]: "" }));
      setReloadTick((n) => n + 1);
      notify.toast(`Sub-kategori "${label}" ditambahkan.`);
    } catch (err) {
      notify.error(err?.message || "Gagal menambahkan sub-kategori.");
    } finally {
      setBusyKey("");
    }
  };

  const handleRenameSubCategory = async (sub) => {
    const nextLabel = window.prompt("Ubah nama sub-kategori:", sub.label);
    if (!nextLabel || nextLabel.trim() === sub.label) return;

    setBusyKey(`sub-${sub.id}`);
    try {
      await updateEventSubCategory(sub.id, { label: nextLabel.trim() });
      setReloadTick((n) => n + 1);
      notify.toast(`Sub-kategori diperbarui menjadi "${nextLabel.trim()}".`);
    } catch (err) {
      notify.error(err?.message || "Gagal memperbarui sub-kategori.");
    } finally {
      setBusyKey("");
    }
  };

  const handleDeleteSubCategory = async (sub) => {
    const confirmed = await notify.confirm({
      title: "Hapus Sub-Kategori?",
      text: `Sub-kategori "${sub.label}" akan dihapus.`,
      confirmText: "Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    setBusyKey(`sub-${sub.id}`);
    try {
      await deleteEventSubCategory(sub.id);
      setReloadTick((n) => n + 1);
      notify.toast(`Sub-kategori "${sub.label}" dihapus.`);
    } catch (err) {
      notify.error(err?.message || "Gagal menghapus sub-kategori.");
    } finally {
      setBusyKey("");
    }
  };

  return (
    <div className="space-y-6">
      {state.error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span>{state.error}</span>
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Coba lagi
          </Button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm sm:flex-row sm:items-center">
        <div className="grid grid-cols-2 gap-1.5 sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab("biaya")}
            className={`flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              tab === "biaya"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Biaya Platform</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                tab === "biaya"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {state.fees.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("kategori")}
            className={`flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              tab === "kategori"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Kategori Event</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                tab === "kategori"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {state.categories.length}
            </span>
          </button>
        </div>

        <Button
          variant="outline"
          size="sm"
          rounded="xl"
          disabled={loading}
          onClick={() => setReloadTick((n) => n + 1)}
          className="w-full justify-center sm:w-auto"
        >
          {loading ? "Memuat..." : "Segarkan"}
        </Button>
      </div>

      {/* TAB 1: BIAYA PLATFORM */}
      {tab === "biaya" && (
        <div className="space-y-6">
          <section className="rounded-3xl border border-brand-200/80 bg-brand-50/40 p-5 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
              Biaya Platform Aktif Saat Ini
            </p>
            {activeFee ? (
              <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                <p className="text-2xl font-black text-slate-900">
                  {formatRupiah(activeFee.nilaiBiaya)}
                </p>
                <span className="text-xs font-semibold text-slate-600">
                  {activeFee.nama} • Diterapkan otomatis pada setiap pesanan tiket baru
                </span>
              </div>
            ) : (
              <p className="mt-1 text-xs font-semibold text-slate-600">
                Belum ada tarif biaya platform aktif (biaya admin Rp 0).
              </p>
            )}
          </section>

          <form
            onSubmit={handleSubmitFee}
            className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {editingFeeId ? "Ubah Tarif Biaya Platform" : "Tambah Tarif Biaya Platform"}
                </h2>
                <p className="text-xs text-slate-500">
                  Hanya satu tarif yang dapat berstatus aktif sekaligus; mengaktifkan tarif baru otomatis menonaktifkan yang lama.
                </p>
              </div>
              {editingFeeId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  rounded="lg"
                  onClick={resetFeeForm}
                >
                  Batal Edit
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Nama Biaya
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={feeName}
                  onChange={(e) => setFeeName(e.target.value)}
                  placeholder="Contoh: Biaya Layanan Standar"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Nominal Biaya per Transaksi (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={feeValue}
                  onChange={(e) => setFeeValue(e.target.value)}
                  placeholder="Contoh: 2500"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={feeActive}
                  onChange={(e) => setFeeActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-brand-600"
                />
                <span>Langsung jadikan tarif aktif</span>
              </label>

              <Button
                type="submit"
                size="sm"
                rounded="xl"
                isLoading={busyKey === "fee-submit"}
                disabled={busyKey === "fee-submit"}
              >
                {editingFeeId ? "Simpan Perubahan" : "Tambah Biaya Platform"}
              </Button>
            </div>
          </form>

          <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h3 className="text-base font-extrabold text-slate-900">Daftar Tarif Tersimpan</h3>
            {loading && state.fees.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Memuat daftar biaya platform...
              </p>
            ) : state.fees.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                Belum ada tarif biaya platform tersimpan.
              </p>
            ) : (
              <div className="space-y-2.5">
                {state.fees.map((fee) => {
                  const isBusy = busyKey === `fee-${fee.id}`;
                  return (
                    <div
                      key={fee.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            {fee.nama}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              fee.aktif
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {fee.aktif ? "Aktif" : "Nonaktif"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-bold text-brand-700">
                          {formatRupiah(fee.nilaiBiaya)} / transaksi
                          <span className="ml-2 font-normal text-slate-400">
                            • Dibuat {fee.dibuatPada}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          rounded="lg"
                          disabled={isBusy}
                          onClick={() => handleStartEditFee(fee)}
                        >
                          Ubah
                        </Button>
                        {!fee.aktif ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            rounded="lg"
                            disabled={isBusy}
                            onClick={() => handleActivateFee(fee)}
                          >
                            Aktifkan
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            rounded="lg"
                            disabled={isBusy}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => handleDeactivateFee(fee)}
                          >
                            Nonaktifkan
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: KATEGORI & SUB-KATEGORI EVENT */}
      {tab === "kategori" && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateCategory}
            className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm"
          >
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Tambah Kategori Event Baru
              </h2>
              <p className="text-xs text-slate-500">
                Kategori dan sub-kategori di sini langsung digunakan pada form pembuatan acara EO dan filter halaman publik.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Nama Kategori
                </label>
                <input
                  type="text"
                  value={catLabel}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCatLabel(next);
                    if (!catIdTouched) setCatId(slugifyCategoryId(next));
                  }}
                  placeholder="Contoh: Kajian & Amal"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  ID Kategori (slug)
                </label>
                <input
                  type="text"
                  value={catId}
                  onChange={(e) => {
                    setCatIdTouched(true);
                    setCatId(slugifyCategoryId(e.target.value));
                  }}
                  placeholder="kajian-amal"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                rounded="xl"
                isLoading={busyKey === "cat-create"}
                disabled={busyKey === "cat-create"}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Tambah Kategori
              </Button>
            </div>
          </form>

          <section className="space-y-4">
            {loading && state.categories.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-400">
                Memuat kategori event...
              </div>
            ) : state.categories.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                Belum ada kategori event tersimpan di server.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {state.categories.map((cat) => {
                  const isBusy = busyKey === `cat-${cat.id}`;
                  return (
                    <article
                      key={cat.id}
                      className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Tag className="h-4 w-4 shrink-0 text-brand-600" />
                            <h3 className="truncate text-sm font-extrabold text-slate-900">
                              {cat.label}
                            </h3>
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                            ID: {cat.id} • {cat.subKategori.length} sub-kategori
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRenameCategory(cat)}
                            title="Ubah nama kategori"
                            className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-brand-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteCategory(cat)}
                            title="Hapus kategori"
                            className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {cat.subKategori.length > 0 ? (
                          cat.subKategori.map((sub) => (
                            <span
                              key={sub.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                            >
                              <span>{sub.label}</span>
                              <button
                                type="button"
                                disabled={busyKey === `sub-${sub.id}`}
                                onClick={() => handleRenameSubCategory(sub)}
                                title="Ubah sub-kategori"
                                className="cursor-pointer text-slate-400 hover:text-brand-700"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `sub-${sub.id}`}
                                onClick={() => handleDeleteSubCategory(sub)}
                                title="Hapus sub-kategori"
                                className="cursor-pointer text-slate-400 hover:text-rose-600"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Belum ada sub-kategori.
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                        <input
                          type="text"
                          value={subInputs[cat.id] || ""}
                          onChange={(e) =>
                            setSubInputs((prev) => ({
                              ...prev,
                              [cat.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddSubCategory(cat);
                            }
                          }}
                          placeholder="Tambah sub-kategori baru..."
                          className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-brand-500 focus:bg-white"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          rounded="xl"
                          isLoading={busyKey === `sub-add-${cat.id}`}
                          disabled={busyKey === `sub-add-${cat.id}`}
                          onClick={() => handleAddSubCategory(cat)}
                        >
                          Tambah
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-400">
          Memuat pengaturan platform...
        </div>
      }
    >
      <AdminSettingsContent />
    </Suspense>
  );
}
