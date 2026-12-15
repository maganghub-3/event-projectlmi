"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/table";
import notify from "@/lib/sweetalert";
import {
  formatIndonesianDateShort,
  getPenyelenggaraById,
  updatePenyelenggaraStatus,
} from "@/features/organizers/api";

const STATUS_META = {
  AKTIF: { label: "Aktif", tone: "success" },
  NONAKTIF: { label: "Nonaktif", tone: "danger" },
};

export default function EoDetailView({ id }) {
  const [state, setState] = useState({ id: null, eo: null, error: "" });
  const [busy, setBusy] = useState(false);

  const loading = state.id !== id;
  const eo = state.id === id ? state.eo : null;
  const loadError = state.id === id ? state.error : "";

  useEffect(() => {
    let active = true;
    getPenyelenggaraById(id)
      .then((found) => {
        if (!active) return;
        setState({ id, eo: found || null, error: "" });
      })
      .catch((err) => {
        if (!active) return;
        setState({
          id,
          eo: null,
          error: err?.message || "Gagal memuat detail penyelenggara.",
        });
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-48 rounded-xl" />
        <Skeleton className="h-32 w-full rounded-3xl" />
        <Skeleton className="h-56 w-full rounded-3xl" />
      </div>
    );
  }

  if (loadError || !eo) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-xs space-y-4">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
          <AlertCircle className="h-6 w-6" />
        </span>
        <h2 className="text-lg font-extrabold text-slate-900">
          {loadError ? "Gagal memuat penyelenggara" : "Penyelenggara tidak ditemukan"}
        </h2>
        <p className="text-xs text-slate-600">
          {loadError ||
            `Data penyelenggara dengan ID ${id} tidak ditemukan di database.`}
        </p>
        <Button
          href="/dashboard-admin/eo/semua"
          variant="outline"
          size="sm"
          rounded="xl"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Kembali ke Semua Penyelenggara
        </Button>
      </div>
    );
  }

  const isSuspended = eo.status === "NONAKTIF";
  const statusMeta = STATUS_META[eo.status] || STATUS_META.AKTIF;
  const eventsCount = eo._count?.event ?? eo.jumlahEvent ?? 0;
  const payoutsCount = eo._count?.penarikanDana ?? 0;

  const handleToggleSuspend = async () => {
    const nextStatus = isSuspended ? "AKTIF" : "NONAKTIF";
    const ok = await notify.confirm({
      title: isSuspended ? "Aktifkan Kembali EO?" : "Nonaktifkan Penyelenggara?",
      text: isSuspended
        ? `"${eo.nama}" akan diaktifkan kembali di platform.`
        : `"${eo.nama}" akan dinonaktifkan sementara.`,
      confirmText: isSuspended ? "Aktifkan EO" : "Nonaktifkan",
      cancelText: "Batal",
      danger: !isSuspended,
    });
    if (!ok) return;

    setBusy(true);
    try {
      const updated = await updatePenyelenggaraStatus(eo.id, nextStatus);
      setState({ id, eo: { ...eo, ...updated }, error: "" });
      notify.success(
        isSuspended
          ? `"${eo.nama}" diaktifkan kembali.`
          : `"${eo.nama}" telah dinonaktifkan.`
      );
    } catch (err) {
      notify.error(err?.message || "Gagal mengubah status penyelenggara.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <Button
          href="/dashboard-admin/eo/semua"
          variant="outline"
          size="sm"
          rounded="xl"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          className="hover:translate-y-0"
        >
          Kembali ke Semua Penyelenggara
        </Button>
      </div>

      {/* Header Profil Penyelenggara */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                #{eo.id}
              </span>
              <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            </div>
            <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
              {eo.nama}
            </h2>
            <p className="text-xs text-slate-600">
              Terdaftar pada{" "}
              <strong className="text-slate-800">
                {formatIndonesianDateShort(eo.dibuatPada)}
              </strong>
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="xl"
            isLoading={busy}
            disabled={busy}
            onClick={handleToggleSuspend}
            leftIcon={
              isSuspended ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Ban className="h-4 w-4" />
              )
            }
            className={
              isSuspended
                ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:translate-y-0"
                : "border-rose-300 text-rose-700 hover:bg-rose-50 hover:translate-y-0"
            }
          >
            {isSuspended ? "Aktifkan Penyelenggara" : "Nonaktifkan Penyelenggara"}
          </Button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5">
            <p className="text-slate-500">Total Event</p>
            <p className="mt-1 flex items-center gap-1.5 text-lg font-black text-slate-900 tabular-nums">
              <CalendarDays className="h-4 w-4 text-brand-700" />
              <span>{eventsCount}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5">
            <p className="text-slate-500">Riwayat Penarikan</p>
            <p className="mt-1 text-lg font-black text-slate-900 tabular-nums">
              {payoutsCount}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 sm:col-span-1">
            <p className="text-slate-500">Status Akun</p>
            <p className="mt-1 text-sm font-extrabold text-slate-900">
              {eo.pengguna?.status || eo.status}
            </p>
          </div>
        </div>
      </section>

      {/* Detail Kontak & Akun Pengguna Terkait */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Building2 className="h-4 w-4 text-brand-700" />
          <h3 className="text-base font-extrabold text-slate-900">
            Informasi Kontak &amp; Akun Admin EO
          </h3>
        </div>

        <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-slate-600">Email Kontak</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 font-mono font-bold text-slate-900 break-all">
              <Mail className="h-3.5 w-3.5 shrink-0 text-brand-700" />
              <span>{eo.emailKontak || "—"}</span>
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-600">Telepon Kontak</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 font-bold text-slate-900">
              <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>{eo.teleponKontak || "—"}</span>
            </dd>
          </div>
          {eo.deskripsi && (
            <div className="sm:col-span-2">
              <dt className="font-semibold text-slate-600">Deskripsi</dt>
              <dd className="mt-1 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 leading-relaxed text-slate-800">
                {eo.deskripsi}
              </dd>
            </div>
          )}
        </dl>

        {eo.pengguna && (
          <div className="rounded-2xl border border-brand-200/70 bg-brand-50/50 p-4 text-xs space-y-2">
            <div className="flex items-center gap-1.5 font-extrabold text-brand-900">
              <ShieldCheck className="h-4 w-4 text-brand-700" />
              <span>Akun Login Penyelenggara (ADMIN_EVENT)</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <p className="text-slate-600">Nama Akun</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {eo.pengguna.nama}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Email Login</p>
                <p className="mt-0.5 font-mono font-bold text-slate-900 break-all">
                  {eo.pengguna.email}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Status</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {eo.pengguna.status}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
