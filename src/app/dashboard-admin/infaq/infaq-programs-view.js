"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Droplets,
  ExternalLink,
  GraduationCap,
  HeartHandshake,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableRow,
  DataTableTh,
  StatusBadge,
} from "@/components/table";
import notify from "@/lib/sweetalert";
import { appendAuditLog, formatRupiah } from "@/data/admin-dashboard-store";
import {
  DEFAULT_INFAQ_PRESET_VALUES,
  INFAQ_CATEGORIES,
} from "@/constants/infaq-programs";
import {
  createInfaqProgram,
  deleteInfaqProgram,
  getInfaqCatalogServerSnapshot,
  getInfaqCatalogSnapshot,
  moveInfaqProgram,
  resetInfaqCatalog,
  setDefaultInfaqProgram,
  setInfaqCatalogEnabled,
  subscribeInfaqCatalog,
  toggleInfaqProgramActive,
  updateInfaqPresets,
  updateInfaqProgram,
} from "@/lib/infaq-catalog-store";
import InfaqProgramModal from "./infaq-program-modal";

const ICON_COMPONENTS = {
  heart: HeartHandshake,
  book: GraduationCap,
  utensils: Utensils,
  droplets: Droplets,
};

const CATEGORY_FILTER_OPTIONS = [
  { value: "ALL", label: "Semua kategori" },
  ...INFAQ_CATEGORIES.map((category) => ({ value: category, label: category })),
];

const STATUS_FILTER_OPTIONS = [
  { value: "ALL", label: "Semua status" },
  { value: "ACTIVE", label: "Aktif" },
  { value: "INACTIVE", label: "Nonaktif" },
];

export default function InfaqProgramsView() {
  const catalog = useSyncExternalStore(
    subscribeInfaqCatalog,
    getInfaqCatalogSnapshot,
    getInfaqCatalogServerSnapshot
  );

  const [activeTab, setActiveTab] = useState("programs");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalState, setModalState] = useState({
    open: false,
    program: null,
  });

  const [newPresetInput, setNewPresetInput] = useState("");

  const { programs, presets, enabled } = catalog;

  const stats = useMemo(() => {
    const totalCollected = programs.reduce(
      (sum, item) => sum + Number(item.collectedAmount || 0),
      0
    );
    const totalDonors = programs.reduce(
      (sum, item) => sum + Number(item.donorCount || 0),
      0
    );
    const activeCount = programs.filter((item) => item.active).length;
    const defaultProgram =
      programs.find((item) => item.isDefault && item.active) ||
      programs.find((item) => item.active) ||
      null;
    return {
      totalCollected,
      totalDonors,
      activeCount,
      defaultProgram,
    };
  }, [programs]);

  const filteredPrograms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return programs.filter((item) => {
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      const matchCategory =
        categoryFilter === "ALL" || item.category === categoryFilter;
      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" ? item.active : !item.active);
      return matchSearch && matchCategory && matchStatus;
    });
  }, [programs, search, categoryFilter, statusFilter]);

  const hasActiveFilters = Boolean(
    search.trim() || categoryFilter !== "ALL" || statusFilter !== "ALL"
  );

  const openCreateModal = () => {
    setModalState({ open: true, program: null });
  };

  const openEditModal = (program) => {
    setModalState({ open: true, program });
  };

  const closeModal = () => {
    setModalState({ open: false, program: null });
  };

  const handleSaveProgram = (payload) => {
    if (modalState.program) {
      updateInfaqProgram(modalState.program.id, payload);
      appendAuditLog(
        "Ubah Program Infaq",
        payload.title,
        `Kategori ${payload.category} • Status ${payload.active ? "Aktif" : "Nonaktif"}`
      );
      notify.toast(`Program "${payload.title}" berhasil diperbarui.`);
    } else {
      createInfaqProgram(payload);
      appendAuditLog(
        "Tambah Program Infaq",
        payload.title,
        `Program baru kategori ${payload.category}`
      );
      notify.toast(`Program "${payload.title}" ditambahkan ke katalog.`);
    }
    closeModal();
  };

  const handleToggleActive = (program) => {
    const activeCount = programs.filter((item) => item.active).length;
    if (program.active && activeCount <= 1) {
      notify.warning(
        "Minimal satu program harus tetap aktif agar pilihan di checkout tidak kosong."
      );
      return;
    }
    toggleInfaqProgramActive(program.id);
    const nextLabel = program.active ? "dinonaktifkan" : "diaktifkan";
    appendAuditLog(
      "Status Program Infaq",
      program.title,
      `Program ${nextLabel}`
    );
    notify.toast(`Program "${program.title}" ${nextLabel}.`);
  };

  const handleSetDefault = (program) => {
    setDefaultInfaqProgram(program.id);
    appendAuditLog(
      "Program Infaq Utama",
      program.title,
      "Dijadikan program default pada langkah Infaq Kebaikan"
    );
    notify.toast(`"${program.title}" dijadikan Program Utama.`);
  };

  const handleDeleteProgram = async (program) => {
    if (programs.length <= 1) {
      notify.warning("Minimal harus tersisa satu program Infaq Kebaikan.");
      return;
    }
    const confirmed = await notify.confirm({
      title: "Hapus Program Infaq?",
      text: `Program "${program.title}" akan dihapus dari daftar pilihan checkout. Tindakan ini tidak memengaruhi transaksi yang sudah tercatat sebelumnya.`,
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    deleteInfaqProgram(program.id);
    appendAuditLog(
      "Hapus Program Infaq",
      program.title,
      "Dihapus dari katalog program checkout"
    );
    notify.toast(`Program "${program.title}" dihapus.`);
  };

  const handleToggleGlobalCheckout = () => {
    const nextEnabled = !enabled;
    setInfaqCatalogEnabled(nextEnabled);
    appendAuditLog(
      "Toggle Infaq Checkout",
      "Langkah Infaq Kebaikan",
      nextEnabled
        ? "Diaktifkan sebelum halaman pembayaran"
        : "Dinonaktifkan (pembeli langsung ke pembayaran)"
    );
    notify.toast(
      nextEnabled
        ? "Langkah Infaq Kebaikan diaktifkan di alur checkout."
        : "Langkah Infaq Kebaikan dinonaktifkan sementara."
    );
  };

  const handleAddPreset = (event) => {
    event.preventDefault();
    const numeric = Number(String(newPresetInput || "").replace(/\D/g, "")) || 0;
    if (numeric < 1000) {
      notify.warning("Nominal preset minimal Rp 1.000.");
      return;
    }
    if (presets.includes(numeric)) {
      notify.warning(`Preset ${formatRupiah(numeric)} sudah ada.`);
      return;
    }
    if (presets.length >= 9) {
      notify.warning("Maksimal 9 tombol preset nominal agar tampilan checkout tetap ringkas.");
      return;
    }
    updateInfaqPresets([...presets, numeric]);
    setNewPresetInput("");
    appendAuditLog(
      "Tambah Preset Infaq",
      formatRupiah(numeric),
      "Ditambahkan ke tombol nominal cepat checkout"
    );
    notify.toast(`Preset ${formatRupiah(numeric)} ditambahkan.`);
  };

  const handleRemovePreset = (value) => {
    if (presets.length <= 1) {
      notify.warning("Minimal harus ada satu preset nominal.");
      return;
    }
    updateInfaqPresets(presets.filter((item) => item !== value));
    notify.toast(`Preset ${formatRupiah(value)} dihapus.`);
  };

  const handleResetPresets = () => {
    updateInfaqPresets(DEFAULT_INFAQ_PRESET_VALUES);
    notify.toast("Preset nominal dikembalikan ke pengaturan bawaan.");
  };

  const handleResetAll = async () => {
    const confirmed = await notify.confirm({
      title: "Reset Katalog Program Infaq?",
      text: "Daftar program, urutan, dan preset nominal akan dikembalikan ke data awal.",
      confirmText: "Ya, Reset",
      cancelText: "Batal",
    });
    if (!confirmed) return;
    resetInfaqCatalog();
    notify.toast("Katalog Program Infaq dikembalikan ke bawaan.");
  };

  const activePrograms = programs.filter((item) => item.active);

  return (
    <section
      aria-label="Kelola Program Infaq Kebaikan"
      className="min-w-0 w-full max-w-full space-y-5"
    >
      {/* 1. KARTU RINGKASAN KPI */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Infaq Terhimpun
          </p>
          <p className="mt-2 text-xl font-black text-emerald-700 tabular-nums">
            {formatRupiah(stats.totalCollected)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Dari {stats.totalDonors.toLocaleString("id-ID")} transaksi donatur
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Program Aktif
          </p>
          <p className="mt-2 text-xl font-black text-slate-900 tabular-nums">
            {stats.activeCount}{" "}
            <span className="text-sm font-bold text-slate-400">
              / {programs.length} program
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tampil di langkah Infaq Kebaikan pembeli
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Program Utama (Default)
          </p>
          <p className="mt-2 truncate text-sm font-extrabold text-brand-700">
            {stats.defaultProgram?.title || "Belum ditentukan"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dipilih otomatis saat pembeli langsung klik preset
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tampil di Checkout
            </p>
            <StatusBadge
              label={enabled ? "Aktif" : "Nonaktif"}
              tone={enabled ? "success" : "neutral"}
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs text-slate-500">
              {presets.length} preset nominal
            </span>
            <button
              type="button"
              onClick={handleToggleGlobalCheckout}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
            >
              {enabled ? "Nonaktifkan" : "Aktifkan"}
            </button>
          </div>
        </div>
      </div>

      {/* 2. TAB NAVIGASI + TOMBOL AKSI (rapi sejajar di mobile & desktop) */}
      <div className="flex flex-col gap-2.5 border-b border-slate-200/90 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Bagian pengelolaan program infaq"
          className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-slate-200/90 bg-white p-1 shadow-2xs sm:inline-flex sm:w-auto"
        >
          {[
            {
              id: "programs",
              label: "Daftar Program",
              mobileLabel: "Program",
              count: programs.length,
            },
            {
              id: "presets",
              label: "Preset Nominal & Pratinjau",
              mobileLabel: "Preset",
              count: presets.length,
            },
          ].map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold whitespace-nowrap transition cursor-pointer sm:px-3 ${
                  selected
                    ? "bg-brand-700 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                <span className="truncate sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={handleResetAll}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
            className="h-10 w-full min-w-0 justify-center px-2.5 whitespace-nowrap sm:h-9 sm:w-auto sm:px-3.5"
          >
            Reset Data
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            rounded="xl"
            onClick={openCreateModal}
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            className="h-10 w-full min-w-0 justify-center px-2.5 whitespace-nowrap sm:h-9 sm:w-auto sm:px-3.5"
          >
            Tambah Program
          </Button>
        </div>
      </div>

      {/* 3. KONTEN TAB 1: DAFTAR PROGRAM */}
      {activeTab === "programs" ? (
        <div className="min-w-0 space-y-4">
          {/* Panel Pencarian & Filter */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="relative sm:col-span-2 lg:col-span-6">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama program, kategori, atau deskripsi..."
                  aria-label="Cari program infaq"
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-8 text-base sm:text-xs font-medium text-slate-900 placeholder:text-slate-500 outline-none transition focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/25"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Bersihkan pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="lg:col-span-3">
                <FormSelect
                  name="filterKategoriInfaq"
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                  options={CATEGORY_FILTER_OPTIONS}
                  aria-label="Filter kategori program infaq"
                  triggerClassName="h-10 rounded-xl border-slate-300 text-xs text-slate-800"
                />
              </div>

              <div className="lg:col-span-3">
                <FormSelect
                  name="filterStatusInfaq"
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  options={STATUS_FILTER_OPTIONS}
                  aria-label="Filter status program infaq"
                  triggerClassName="h-10 rounded-xl border-slate-300 text-xs text-slate-800"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
              <p className="font-semibold text-slate-700 tabular-nums">
                Menampilkan {filteredPrograms.length} dari {programs.length} program
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("ALL");
                    setStatusFilter("ALL");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hapus filter</span>
                </button>
              )}
            </div>
          </div>

          {/* Daftar Kartu Khusus Mobile (< md) agar tidak kepotong oleh tabel lebar */}
          <div className="space-y-3 md:hidden">
            {filteredPrograms.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/90 bg-white px-5 py-10 text-center shadow-2xs">
                <p className="text-sm font-bold text-slate-900">
                  Tidak ada program infaq yang cocok.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Coba ubah filter pencarian atau tambahkan program baru.
                </p>
              </div>
            ) : (
              filteredPrograms.map((program) => {
                const IconComp =
                  ICON_COMPONENTS[program.iconKey] || HeartHandshake;
                const globalIdx = programs.findIndex(
                  (item) => item.id === program.id
                );
                const pct =
                  program.targetAmount > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (program.collectedAmount / program.targetAmount) * 100
                        )
                      )
                    : null;

                return (
                  <article
                    key={program.id}
                    className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${program.accentBg} ${program.accentText} ${program.accentRing}`}
                        >
                          <IconComp className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold leading-snug text-slate-900 break-words">
                            {program.title}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {program.category}
                          </p>
                          {(program.isDefault || program.badge) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1">
                              {program.isDefault && (
                                <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200">
                                  <Star
                                    className="h-2.5 w-2.5 fill-current"
                                    aria-hidden="true"
                                  />
                                  Utama
                                </span>
                              )}
                              {program.badge && (
                                <span className="whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                                  {program.badge}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <StatusBadge
                        label={program.active ? "Aktif" : "Nonaktif"}
                        tone={program.active ? "success" : "neutral"}
                      />
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                      <div className="flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="font-extrabold text-slate-900">
                          {formatRupiah(program.collectedAmount)}
                        </span>
                        {pct !== null && (
                          <span className="text-[11px] font-bold text-emerald-700">
                            {pct}%
                          </span>
                        )}
                      </div>
                      {pct !== null && (
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                      <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                        {program.donorCount.toLocaleString("id-ID")} donatur
                        {program.targetAmount > 0
                          ? ` • Target ${formatRupiah(program.targetAmount)}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={globalIdx <= 0 || hasActiveFilters}
                          onClick={() => moveInfaqProgram(program.id, "up")}
                          aria-label={`Geser ${program.title} ke atas`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            globalIdx < 0 ||
                            globalIdx >= programs.length - 1 ||
                            hasActiveFilters
                          }
                          onClick={() => moveInfaqProgram(program.id, "down")}
                          aria-label={`Geser ${program.title} ke bawah`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(program)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-700 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ubah</span>
                        </button>

                        {!program.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(program)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                          >
                            <Star className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Utama</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleActive(program)}
                          className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold transition cursor-pointer ${
                            program.active
                              ? "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          {program.active ? "Nonaktifkan" : "Aktifkan"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteProgram(program)}
                          aria-label={`Hapus ${program.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Tabel Daftar Program Infaq (Tablet & Desktop >= md) */}
          <div className="hidden md:block">
            <DataTable
              caption="Daftar program Infaq Kebaikan yang dikelola Super Admin"
              tableClassName="min-w-175 lg:min-w-220"
            >
            <DataTableHead>
              <tr>
                <DataTableTh stickyLeft className="px-4">
                  Program Infaq
                </DataTableTh>
                <DataTableTh>Penghimpunan</DataTableTh>
                <DataTableTh>Status</DataTableTh>
                <DataTableTh align="center">Urutan</DataTableTh>
                <DataTableTh align="right" className="px-4">
                  Aksi
                </DataTableTh>
              </tr>
            </DataTableHead>

            <DataTableBody>
              {filteredPrograms.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <p className="text-sm font-bold text-slate-900">
                      Tidak ada program infaq yang cocok.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Coba ubah filter pencarian atau tambahkan program baru.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPrograms.map((program) => {
                  const IconComp =
                    ICON_COMPONENTS[program.iconKey] || HeartHandshake;
                  const globalIdx = programs.findIndex(
                    (item) => item.id === program.id
                  );
                  const pct =
                    program.targetAmount > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (program.collectedAmount / program.targetAmount) * 100
                          )
                        )
                      : null;

                  return (
                    <DataTableRow key={program.id}>
                      <DataTableCell
                        stickyLeft
                        className="max-w-48 px-3 sm:max-w-72 sm:px-4"
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ${program.accentBg} ${program.accentText} ${program.accentRing}`}
                          >
                            <IconComp className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              title={program.title}
                              className="truncate font-bold text-slate-900"
                            >
                              {program.title}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              {program.category}
                              <span className="hidden sm:inline">
                                {" "}
                                • {program.impact}
                              </span>
                            </p>
                            {(program.isDefault || program.badge) && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                {program.isDefault && (
                                  <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200">
                                    <Star
                                      className="h-2.5 w-2.5 fill-current"
                                      aria-hidden="true"
                                    />
                                    Utama
                                  </span>
                                )}
                                {program.badge && (
                                  <span className="whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                                    {program.badge}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </DataTableCell>

                      <DataTableCell className="min-w-44">
                        <div className="flex items-baseline justify-between gap-2 tabular-nums">
                          <span className="font-extrabold text-slate-900">
                            {formatRupiah(program.collectedAmount)}
                          </span>
                          {pct !== null && (
                            <span className="text-[11px] font-bold text-emerald-700">
                              {pct}%
                            </span>
                          )}
                        </div>
                        {pct !== null && (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                        <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                          {program.donorCount.toLocaleString("id-ID")} donatur
                          {program.targetAmount > 0
                            ? ` • Target ${formatRupiah(program.targetAmount)}`
                            : ""}
                        </p>
                      </DataTableCell>

                      <DataTableCell className="whitespace-nowrap">
                        <StatusBadge
                          label={program.active ? "Aktif" : "Nonaktif"}
                          tone={program.active ? "success" : "neutral"}
                        />
                      </DataTableCell>

                      <DataTableCell className="whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={globalIdx <= 0 || hasActiveFilters}
                            onClick={() => moveInfaqProgram(program.id, "up")}
                            title={
                              hasActiveFilters
                                ? "Hapus filter untuk mengubah urutan"
                                : "Geser ke atas"
                            }
                            aria-label={`Geser ${program.title} ke atas`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              globalIdx < 0 ||
                              globalIdx >= programs.length - 1 ||
                              hasActiveFilters
                            }
                            onClick={() => moveInfaqProgram(program.id, "down")}
                            title={
                              hasActiveFilters
                                ? "Hapus filter untuk mengubah urutan"
                                : "Geser ke bawah"
                            }
                            aria-label={`Geser ${program.title} ke bawah`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </DataTableCell>

                      <DataTableCell className="whitespace-nowrap px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(program)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-700 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ubah</span>
                          </button>

                          {!program.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleSetDefault(program)}
                              title="Jadikan program default"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                            >
                              <Star className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Utama</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleActive(program)}
                            className={`inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold transition cursor-pointer ${
                              program.active
                                ? "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100"
                            }`}
                          >
                            {program.active ? "Nonaktifkan" : "Aktifkan"}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteProgram(program)}
                            aria-label={`Hapus ${program.title}`}
                            title="Hapus program"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </DataTableCell>
                    </DataTableRow>
                  );
                })
              )}
            </DataTableBody>
            </DataTable>
          </div>
        </div>
      ) : (
        /* 4. KONTEN TAB 2: PRESET NOMINAL & PRATINJAU CHECKOUT */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Pengaturan Preset & Visibilitas */}
          <div className="min-w-0 space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-extrabold text-slate-900">
                    Langkah Infaq Sebelum Pembayaran
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    Jika aktif, pembeli diarahkan ke halaman opsional{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] break-all">
                      /checkout/infaq
                    </code>{" "}
                    sebelum memilih metode pembayaran.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={handleToggleGlobalCheckout}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                    enabled ? "bg-brand-700" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                      enabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-extrabold text-slate-900">
                    Preset Nominal Cepat
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Daftar tombol nominal yang langsung bisa diklik pembeli (selalu
                    tersedia juga input nominal bebas).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetPresets}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bawaan</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {presets.map((value) => (
                  <span
                    key={value}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-xs font-extrabold text-brand-800 tabular-nums"
                  >
                    <span>{formatRupiah(value)}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePreset(value)}
                      aria-label={`Hapus preset ${formatRupiah(value)}`}
                      className="rounded-full p-0.5 text-brand-600 transition hover:bg-brand-200/70 hover:text-brand-900 cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>

              <form
                onSubmit={handleAddPreset}
                className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20">
                  <span className="text-xs font-bold text-slate-500">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      newPresetInput
                        ? Number(
                            String(newPresetInput).replace(/\D/g, "") || 0
                          ).toLocaleString("id-ID")
                        : ""
                    }
                    onChange={(e) =>
                      setNewPresetInput(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="Tambah nominal baru, mis. 20.000"
                    aria-label="Nominal preset baru"
                    className="h-10 w-full min-w-0 bg-transparent text-base sm:text-xs font-bold text-slate-900 outline-none tabular-nums"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  rounded="xl"
                  leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                  className="h-10 w-full justify-center px-4 sm:w-auto"
                >
                  Tambah Preset
                </Button>
              </form>
            </div>
          </div>

          {/* Pratinjau Langsung Tampilan Pembeli */}
          <div className="min-w-0 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Pratinjau Pembeli</span>
                </div>
                <Link
                  href="/checkout/infaq"
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
                >
                  <span>Buka halaman</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>

              {!enabled ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                  Langkah Infaq Kebaikan sedang <strong>dinonaktifkan</strong>.
                  Pembeli akan langsung diarahkan dari Detail Pemesan ke Pembayaran.
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Program Aktif ({activePrograms.length})
                    </p>
                    {activePrograms.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                          item.isDefault
                            ? "border-brand-500 bg-brand-50/50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {item.category}
                          </p>
                        </div>
                        {item.isDefault && (
                          <span className="shrink-0 rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white">
                            Utama
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Tombol Preset Nominal
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {presets.map((value) => (
                        <span
                          key={value}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-center text-xs font-bold text-slate-800 tabular-nums"
                        >
                          {formatRupiah(value)}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / UBAH PROGRAM */}
      <InfaqProgramModal
        key={modalState.program?.id || (modalState.open ? "new" : "closed")}
        open={modalState.open}
        initialProgram={modalState.program}
        onClose={closeModal}
        onSave={handleSaveProgram}
      />
    </section>
  );
}
