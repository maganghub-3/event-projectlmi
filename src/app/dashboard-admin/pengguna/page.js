"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Trash2, Users } from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  deleteAdminEoUser,
  getAdminEoUsers,
  updateAdminEoUserStatus,
} from "@/features/admin/management-api";

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [reloadTick, setReloadTick] = useState(1);
  const [busyId, setBusyId] = useState(null);

  const [state, setState] = useState({
    loadedTick: 0,
    users: [],
    error: "",
  });

  useEffect(() => {
    let active = true;
    getAdminEoUsers()
      .then((users) => {
        if (!active) return;
        setState({ loadedTick: reloadTick, users, error: "" });
      })
      .catch((err) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loadedTick: reloadTick,
          error: err?.message || "Gagal memuat daftar akun pengguna dari server.",
        }));
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const loading = state.loadedTick !== reloadTick;
  const users = state.users;

  const counts = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => u.status === "AKTIF").length,
      blocked: users.filter((u) => u.status === "DIBLOKIR").length,
      linkedEo: users.filter((u) => Boolean(u.penyelenggaraId)).length,
    }),
    [users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.organizerName.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q);
      const matchStatus = statusFilter === "ALL" || u.status === statusFilter;
      return matchQuery && matchStatus;
    });
  }, [users, search, statusFilter]);

  const handleToggleBlock = async (u) => {
    const isBlocked = u.status === "DIBLOKIR";
    const nextStatus = isBlocked ? "AKTIF" : "DIBLOKIR";
    const confirmed = await notify.confirm({
      title: isBlocked ? "Aktifkan Kembali Akun EO?" : "Blokir Akun EO Ini?",
      text: isBlocked
        ? `Akun "${u.name}" (${u.email}) akan diaktifkan kembali dan dapat login ke Dashboard EO.`
        : `Akun "${u.name}" (${u.email}) akan diblokir dan tidak dapat mengakses Dashboard EO.`,
      confirmText: isBlocked ? "Aktifkan Akun" : "Blokir Akun",
      cancelText: "Batal",
      danger: !isBlocked,
    });
    if (!confirmed) return;

    setBusyId(u.id);
    try {
      await updateAdminEoUserStatus(u.id, nextStatus);
      setReloadTick((n) => n + 1);
      notify.success(
        isBlocked
          ? `Akun ${u.name} telah diaktifkan kembali.`
          : `Akun ${u.name} telah diblokir.`
      );
    } catch (err) {
      notify.error(err?.message || "Gagal memperbarui status akun.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (u) => {
    const confirmed = await notify.confirm({
      title: "Hapus Akun Admin EO?",
      text: `Akun "${u.name}" (${u.email}) akan dihapus permanen dari server.`,
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    setBusyId(u.id);
    try {
      await deleteAdminEoUser(u.id);
      setReloadTick((n) => n + 1);
      notify.success(`Akun ${u.name} berhasil dihapus.`);
    } catch (err) {
      notify.error(err?.message || "Akun tidak dapat dihapus.");
    } finally {
      setBusyId(null);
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

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
            Total Akun Admin EO
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
            {counts.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Terdaftar di sistem</p>
        </div>

        <div className="rounded-3xl border border-emerald-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Akun Aktif
          </p>
          <p className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">
            {counts.active}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Dapat login &amp; kelola acara</p>
        </div>

        <div className="rounded-3xl border border-rose-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Akun Diblokir
          </p>
          <p className="mt-1 text-2xl font-black text-rose-700 tabular-nums">
            {counts.blocked}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Akses login dicabut</p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Terhubung ke EO
          </p>
          <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
            {counts.linkedEo}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Memiliki organisasi aktif</p>
        </div>
      </div>

      {/* Main Card */}
      <section className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition focus-within:border-brand-500 focus-within:bg-white md:w-80">
            <Icon name="search" className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, organisasi EO, kota..."
              className="w-full bg-transparent text-xs font-medium text-slate-800 placeholder-slate-400 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FormSelect
              name="userStatusFilter"
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-44"
              options={[
                { value: "ALL", label: "Semua Status" },
                { value: "AKTIF", label: "Aktif" },
                { value: "DIBLOKIR", label: "Diblokir" },
              ]}
            />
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
            <Button
              variant="primary"
              size="sm"
              rounded="xl"
              href="/dashboard-admin/eo/pendaftaran"
              leftIcon={<ShieldCheck className="h-4 w-4" />}
              className="w-full justify-center sm:w-auto"
            >
              Aktivasi EO Baru
            </Button>
          </div>
        </div>

        <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-4 font-bold">Nama &amp; Kontak</th>
                <th className="pb-3 pr-4 font-bold">Organisasi EO</th>
                <th className="pb-3 pr-4 font-bold">Kota</th>
                <th className="pb-3 pr-4 font-bold">Terdaftar</th>
                <th className="pb-3 pr-4 font-bold">Status</th>
                <th className="pb-3 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Memuat daftar akun Admin EO...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    {users.length === 0
                      ? "Belum ada akun Admin EO terdaftar."
                      : "Tidak ada akun yang cocok dengan filter Anda."}
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const isBlocked = u.status === "DIBLOKIR";
                  const isBusy = busyId === u.id;
                  return (
                    <tr key={u.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4">
                        <p className="font-bold text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                        {u.phone !== "-" && (
                          <p className="text-[10px] text-slate-400">{u.phone}</p>
                        )}
                      </td>
                      <td className="py-3.5 pr-4">
                        {u.penyelenggaraId ? (
                          <Link
                            href={`/dashboard-admin/eo/semua/${u.penyelenggaraId}`}
                            className="font-semibold text-brand-700 hover:underline"
                          >
                            {u.organizerName}
                          </Link>
                        ) : (
                          <span className="text-slate-400">Belum terhubung</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4 text-slate-600">
                        {u.city}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4 text-slate-500">
                        {u.joinedAt}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            isBlocked
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isBlocked ? "Diblokir" : "Aktif"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleBlock(u)}
                            className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[11px] font-bold transition disabled:opacity-50 ${
                              isBlocked
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            }`}
                          >
                            {isBlocked ? "Aktifkan" : "Blokir"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteUser(u)}
                            title="Hapus akun"
                            className="cursor-pointer rounded-xl border border-rose-200 p-1.5 text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 text-[11px] leading-relaxed text-slate-600">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p>
            Halaman ini menampilkan akun <strong>Admin EO</strong> dari{" "}
            <code className="font-mono">GET /api/admin-event</code>. Akun EO baru dibuat otomatis saat Anda menyetujui pengajuan di menu{" "}
            <Link
              href="/dashboard-admin/eo/pendaftaran"
              className="font-bold text-brand-700 hover:underline"
            >
              Pendaftaran EO
            </Link>
            . Manajemen daftar akun Pembeli &amp; Staf Admin internal tambahan akan aktif setelah endpoint-nya tersedia di backend.
          </p>
        </div>
      </section>
    </div>
  );
}
