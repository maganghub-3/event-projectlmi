"use client";

import { useEffect, useState } from "react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import { downloadCsv, formatRupiah } from "@/data/admin-dashboard-store";
import {
  createAdminDonationPayout,
  getAdminFinanceData,
  updateAdminDonationPayoutStatus,
  updateAdminEoPayoutStatus,
} from "@/features/admin/finance-api";
import { AdminEventRevenueBarChart } from "../admin-charts";

const PAYOUT_BADGE = {
  MENUNGGU: { label: "Menunggu", cls: "bg-amber-100 text-amber-800" },
  DISETUJUI: { label: "Disetujui (Siap Transfer)", cls: "bg-brand-100 text-brand-700" },
  DICAIRKAN: { label: "Sudah Dicairkan", cls: "bg-emerald-100 text-emerald-800" },
  DITOLAK: { label: "Ditolak", cls: "bg-rose-100 text-rose-700" },
};

const EMPTY_SUMMARY = {
  totalGmv: 0,
  totalPlatformFee: 0,
  totalInfaq: 0,
  infaqTxCount: 0,
  paidOrdersCount: 0,
  donationAvailableBalance: 0,
};

export default function AdminFinancePage() {
  const [tab, setTab] = useState("donasi");
  const [reloadTick, setReloadTick] = useState(1);
  const [busyKey, setBusyKey] = useState("");
  const [donationAmount, setDonationAmount] = useState("");
  const [submittingDonation, setSubmittingDonation] = useState(false);

  const [state, setState] = useState({
    loadedTick: 0,
    summary: EMPTY_SUMMARY,
    activePlatformFeeConfig: null,
    eventFinance: [],
    donationPayouts: [],
    eoPayouts: [],
    eoPayoutAccessBlocked: false,
    error: "",
  });

  useEffect(() => {
    let active = true;
    getAdminFinanceData()
      .then((res) => {
        if (!active) return;
        setState({
          loadedTick: reloadTick,
          ...res,
          error: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loadedTick: reloadTick,
          error: err?.message || "Gagal memuat data keuangan dari server.",
        }));
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const loading = state.loadedTick !== reloadTick;
  const {
    summary,
    activePlatformFeeConfig,
    eventFinance,
    donationPayouts,
    eoPayouts,
    eoPayoutAccessBlocked,
  } = state;

  const platformFeeSubtitle = activePlatformFeeConfig
    ? `Tarif aktif: ${formatRupiah(activePlatformFeeConfig.nilaiBiaya ?? activePlatformFeeConfig.nominal ?? 0)} / transaksi`
    : "Dari seluruh transaksi lunas";

  const handleCreateDonationPayout = async (event) => {
    event.preventDefault();
    const amount = Number(String(donationAmount || "").replace(/[^\d.]/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) {
      notify.error("Masukkan nominal pencairan donasi yang valid.");
      return;
    }
    if (amount > summary.donationAvailableBalance) {
      notify.error(
        `Nominal melebihi saldo donasi tersedia (${formatRupiah(summary.donationAvailableBalance)}).`
      );
      return;
    }

    const confirmed = await notify.confirm({
      title: "Ajukan Pencairan Donasi?",
      text: `Dana infaq/donasi sebesar ${formatRupiah(amount)} akan dibuatkan pengajuan pencairan.`,
      confirmText: "Ya, Ajukan",
      cancelText: "Batal",
    });
    if (!confirmed) return;

    setSubmittingDonation(true);
    try {
      await createAdminDonationPayout(amount);
      setDonationAmount("");
      setReloadTick((n) => n + 1);
      notify.success("Pengajuan pencairan donasi berhasil dibuat.");
    } catch (err) {
      notify.error(err?.message || "Gagal membuat pengajuan pencairan donasi.");
    } finally {
      setSubmittingDonation(false);
    }
  };

  const handleDonationStatusAction = async (payout, nextStatus) => {
    const titles = {
      DISETUJUI: "Setujui Pencairan Donasi?",
      DICAIRKAN: "Konfirmasi Donasi Sudah Disalurkan?",
      DITOLAK: "Tolak Pengajuan Pencairan Donasi?",
    };
    const confirmed = await notify.confirm({
      title: titles[nextStatus],
      text: `${payout.id} senilai ${formatRupiah(payout.amount)} (diajukan oleh ${payout.requestedBy}).`,
      confirmText: "Ya, Konfirmasi",
      cancelText: "Batal",
      danger: nextStatus === "DITOLAK",
    });
    if (!confirmed) return;

    const actionKey = `don-${payout.rawId}`;
    setBusyKey(actionKey);
    try {
      await updateAdminDonationPayoutStatus(payout.rawId, nextStatus);
      setReloadTick((n) => n + 1);
      notify.success(`Status pencairan donasi ${payout.id} diperbarui menjadi ${nextStatus}.`);
    } catch (err) {
      notify.error(err?.message || "Gagal memperbarui status pencairan donasi.");
    } finally {
      setBusyKey("");
    }
  };

  const handleEoPayoutAction = async (payout, nextStatus) => {
    const titles = {
      DISETUJUI: "Setujui Pengajuan Pencairan EO?",
      DICAIRKAN: "Konfirmasi Dana Sudah Ditransfer ke EO?",
      DITOLAK: "Tolak Pengajuan Pencairan EO?",
    };
    const confirmed = await notify.confirm({
      title: titles[nextStatus],
      text: `${payout.id} • ${payout.organizerName} senilai ${formatRupiah(payout.amount)} ke ${payout.bankName} (${payout.accountMasked}).`,
      confirmText: "Ya, Konfirmasi",
      cancelText: "Batal",
      danger: nextStatus === "DITOLAK",
    });
    if (!confirmed) return;

    const actionKey = `eo-${payout.rawId}`;
    setBusyKey(actionKey);
    try {
      await updateAdminEoPayoutStatus(payout.rawId, nextStatus);
      setReloadTick((n) => n + 1);
      notify.success(`Status pencairan ${payout.id} diperbarui menjadi ${nextStatus}.`);
    } catch (err) {
      notify.error(err?.message || "Gagal memperbarui status pencairan EO.");
    } finally {
      setBusyKey("");
    }
  };

  const handleExportFinance = () => {
    if (!eventFinance.length) {
      notify.info("Belum ada data keuangan per event untuk diekspor.");
      return;
    }
    downloadCsv(
      "rekap-keuangan-infaq-lmi.csv",
      [
        "Event",
        "Penyelenggara",
        "Tiket Terjual",
        "GMV Tiket",
        "Biaya Platform",
        "Infaq Kebaikan Terkumpul",
      ],
      eventFinance.map((ev) => [
        ev.title,
        ev.organizerName,
        ev.sold,
        ev.revenue,
        ev.platformFee,
        ev.infaqCollected,
      ])
    );
    notify.success("Rekap keuangan & infaq berhasil diunduh.");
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

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total GMV Tiket
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
            {formatRupiah(summary.totalGmv)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Dari {summary.paidOrdersCount} transaksi lunas
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
            Pendapatan Biaya Platform
          </p>
          <p className="mt-1 text-2xl font-black text-brand-700 tabular-nums">
            {formatRupiah(summary.totalPlatformFee)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{platformFeeSubtitle}</p>
        </div>

        <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Infaq Kebaikan Terkumpul
          </p>
          <p className="mt-1 text-2xl font-black text-amber-700 tabular-nums">
            {formatRupiah(summary.totalInfaq)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {summary.infaqTxCount} transaksi ber-infaq
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Saldo Donasi Siap Cair
          </p>
          <p className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">
            {formatRupiah(summary.donationAvailableBalance)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {donationPayouts.filter((p) => p.status === "MENUNGGU" || p.status === "DISETUJUI").length} pengajuan donasi aktif
          </p>
        </div>
      </div>

      {/* Grafik Perbandingan Biaya Platform & Infaq per Event */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Perbandingan Biaya Platform &amp; Infaq Kebaikan per Event
            </h2>
            <p className="text-xs text-slate-500">
              Visualisasi kontribusi biaya platform dan donasi infaq dari 5 event teratas
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            disabled={loading}
            onClick={() => setReloadTick((n) => n + 1)}
          >
            {loading ? "Memuat..." : "Segarkan"}
          </Button>
        </div>
        <AdminEventRevenueBarChart events={eventFinance} />
      </section>

      {/* Tabs */}
      <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm sm:flex-row sm:items-center">
        <div className="grid grid-cols-3 gap-1.5 sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab("donasi")}
            className={`cursor-pointer rounded-xl px-3 py-2.5 text-center text-xs font-bold leading-snug transition sm:px-4 ${
              tab === "donasi"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Pencairan Donasi
          </button>
          <button
            type="button"
            onClick={() => setTab("pencairan")}
            className={`cursor-pointer rounded-xl px-3 py-2.5 text-center text-xs font-bold leading-snug transition sm:px-4 ${
              tab === "pencairan"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Pencairan EO
          </button>
          <button
            type="button"
            onClick={() => setTab("rekap")}
            className={`cursor-pointer rounded-xl px-3 py-2.5 text-center text-xs font-bold leading-snug transition sm:px-4 ${
              tab === "rekap"
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Rekap per Event
          </button>
        </div>

        <Button
          variant="outline"
          size="sm"
          rounded="xl"
          onClick={handleExportFinance}
          className="w-full justify-center sm:w-auto"
        >
          Export Rekap CSV
        </Button>
      </div>

      {/* TAB 1: PENCAIRAN DONASI / INFAQ (SUPER_ADMIN) */}
      {tab === "donasi" && (
        <section className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 lg:flex-row lg:items-end">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Pencairan Dana Donasi &amp; Infaq
              </h2>
              <p className="text-xs text-slate-500">
                Dana donasi hanya dapat ditarik oleh Super Admin. Alur: Menunggu → Disetujui → Sudah Dicairkan.
              </p>
            </div>

            <form
              onSubmit={handleCreateDonationPayout}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <input
                type="number"
                min="1"
                step="1000"
                value={donationAmount}
                onChange={(e) => setDonationAmount(e.target.value)}
                placeholder={`Maks. ${formatRupiah(summary.donationAvailableBalance)}`}
                aria-label="Nominal pencairan donasi"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white sm:w-56"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                rounded="xl"
                isLoading={submittingDonation}
                disabled={submittingDonation || summary.donationAvailableBalance <= 0}
                className="h-10 shrink-0 justify-center"
              >
                Ajukan Pencairan Donasi
              </Button>
            </form>
          </div>

          <div className="space-y-3">
            {loading && donationPayouts.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Memuat riwayat pencairan donasi...
              </p>
            ) : donationPayouts.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                Belum ada pengajuan pencairan donasi.
              </p>
            ) : (
              donationPayouts.map((payout) => {
                const badge = PAYOUT_BADGE[payout.status] || PAYOUT_BADGE.MENUNGGU;
                const isBusy = busyKey === `don-${payout.rawId}`;
                return (
                  <div
                    key={payout.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition hover:bg-white lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-brand-600">
                          {payout.id}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {payout.requestedAt}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Pencairan Infaq —{" "}
                        <span className="text-amber-700">{formatRupiah(payout.amount)}</span>
                      </h3>
                      <p className="text-xs text-slate-500">
                        Diajukan oleh: <strong className="text-slate-700">{payout.requestedBy}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {payout.status === "MENUNGGU" && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDonationStatusAction(payout, "DITOLAK")}
                            className="cursor-pointer rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDonationStatusAction(payout, "DISETUJUI")}
                            className="cursor-pointer rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
                          >
                            Setujui
                          </button>
                        </>
                      )}
                      {payout.status === "DISETUJUI" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDonationStatusAction(payout, "DICAIRKAN")}
                          className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Tandai Sudah Dicairkan
                        </button>
                      )}
                      {payout.status === "DICAIRKAN" && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <Icon name="checkBadge" className="h-4 w-4" />
                          Selesai
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 2: PENCAIRAN DANA EO */}
      {tab === "pencairan" && (
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Permohonan Pencairan Dana (Payout EO)
            </h2>
            <p className="text-xs text-slate-500">
              Alur pencairan: Menunggu → Disetujui → Sudah Dicairkan setelah bukti transfer bank diverifikasi.
            </p>
          </div>

          {eoPayoutAccessBlocked ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <p className="font-bold">Menunggu akses daftar penarikan EO di backend</p>
              <p className="mt-1">
                Endpoint <code className="font-mono font-bold">GET /api/penarikan-dana</code> saat ini hanya mengizinkan role EO (403 untuk Super Admin), meskipun <code className="font-mono font-bold">PATCH /api/penarikan-dana/[id]</code> sudah siap. Begitu backend membuka akses Super Admin pada route daftar tersebut, antrean pencairan EO akan otomatis muncul di sini.
              </p>
            </div>
          ) : loading && eoPayouts.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Memuat antrean pencairan EO...
            </p>
          ) : eoPayouts.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
              Belum ada pengajuan pencairan dana dari penyelenggara.
            </p>
          ) : (
            <div className="space-y-3">
              {eoPayouts.map((payout) => {
                const badge = PAYOUT_BADGE[payout.status] || PAYOUT_BADGE.MENUNGGU;
                const isBusy = busyKey === `eo-${payout.rawId}`;
                return (
                  <div
                    key={payout.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition hover:bg-white lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-brand-600">
                          {payout.id}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {payout.requestedAt}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {payout.organizerName} —{" "}
                        <span className="text-emerald-700">{formatRupiah(payout.amount)}</span>
                      </h3>
                      <p className="text-xs text-slate-600">
                        Tujuan: <strong>{payout.bankName}</strong> ({payout.accountMasked}) a.n.{" "}
                        <strong>{payout.accountHolder}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {payout.status === "MENUNGGU" && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleEoPayoutAction(payout, "DITOLAK")}
                            className="cursor-pointer rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleEoPayoutAction(payout, "DISETUJUI")}
                            className="cursor-pointer rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
                          >
                            Setujui
                          </button>
                        </>
                      )}
                      {payout.status === "DISETUJUI" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleEoPayoutAction(payout, "DICAIRKAN")}
                          className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Tandai Sudah Dicairkan
                        </button>
                      )}
                      {payout.status === "DICAIRKAN" && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <Icon name="checkBadge" className="h-4 w-4" />
                          Selesai
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: REKAP INFAQ & BIAYA PLATFORM PER EVENT */}
      {tab === "rekap" && (
        <section className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Rekap Pendapatan &amp; Infaq per Event
            </h2>
            <p className="text-xs text-slate-500">
              Rincian aktual biaya layanan platform dan penghimpunan Infaq Kebaikan dari transaksi lunas.
            </p>
          </div>

          <div className="-mx-6 overflow-x-auto px-6">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-4 font-bold">Event</th>
                  <th className="pb-3 pr-4 font-bold">Penyelenggara</th>
                  <th className="pb-3 pr-4 font-bold">Tiket Terjual</th>
                  <th className="pb-3 pr-4 font-bold">GMV Tiket</th>
                  <th className="pb-3 pr-4 font-bold">Biaya Platform</th>
                  <th className="pb-3 font-bold">Infaq Terkumpul</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && eventFinance.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                      Memuat rekap keuangan per event...
                    </td>
                  </tr>
                ) : eventFinance.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                      Belum ada acara yang tercatat.
                    </td>
                  </tr>
                ) : (
                  eventFinance.map((ev) => (
                    <tr key={ev.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-bold text-slate-900">{ev.title}</td>
                      <td className="py-3.5 pr-4 text-slate-600">{ev.organizerName}</td>
                      <td className="py-3.5 pr-4 font-semibold text-slate-700">
                        {ev.sold.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3.5 pr-4 font-bold text-slate-900">
                        {formatRupiah(ev.revenue)}
                      </td>
                      <td className="py-3.5 pr-4 font-bold text-brand-700">
                        {formatRupiah(ev.platformFee)}
                      </td>
                      <td className="py-3.5 font-extrabold text-amber-700">
                        {formatRupiah(ev.infaqCollected)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
