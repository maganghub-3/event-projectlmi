"use client";

import { useState } from "react";
import {
  Check,
  Minus,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import { appendAuditLog, useAdminStore } from "@/data/admin-dashboard-store";
import {
  INTERNAL_ADMIN_ROLE_IDS,
  PERMISSION_MATRIX,
  ROLE_META,
  isInternalAdminRole,
} from "@/constants/admin-roles";
import AddStaffModal from "./add-staff-modal";

const PRIMARY_SUPER_ADMIN_EMAIL = "admin@lmi.id";

export default function AdminUsersPage() {
  const { data, update } = useAdminStore();
  const [tab, setTab] = useState("internal"); // "internal" | "public"
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [addModalOpen, setAddModalOpen] = useState(false);

  const users = data.users || [];
  const internalUsers = users.filter((u) => isInternalAdminRole(u.role));
  const publicUsers = users.filter((u) => !isInternalAdminRole(u.role));

  const sourceList = tab === "internal" ? internalUsers : publicUsers;
  const filtered = sourceList.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      String(u.city || "").toLowerCase().includes(q) ||
      String(u.division || "").toLowerCase().includes(q);
    const matchRole = roleFilter === "ALL" || u.role === roleFilter;
    const matchStatus = statusFilter === "ALL" || u.status === statusFilter;
    return matchQuery && matchRole && matchStatus;
  });

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setRoleFilter("ALL");
    setStatusFilter("ALL");
    setSearch("");
  };

  const handleAddStaff = (payload) => {
    const joinedAt = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const created = {
      id: `usr-${Date.now().toString(36)}`,
      name: payload.name,
      email: payload.email,
      password: payload.password,
      phone: payload.phone,
      city: payload.city,
      division: payload.division,
      role: payload.role,
      status: "AKTIF",
      ordersCount: 0,
      joinedAt,
    };

    update((prev) => ({
      ...prev,
      users: [created, ...(prev.users || [])],
      auditLogs: appendAuditLog(prev, {
        action: "TAMBAH_STAF_ADMIN",
        entity: "Pengguna",
        target: created.name,
        detail: `Membuat akun staf internal ${created.email} dengan peran ${ROLE_META[created.role]?.label || created.role}.`,
      }),
    }));
    notify.success(
      `Akun ${created.name} (${ROLE_META[created.role]?.label}) berhasil dibuat dan siap digunakan untuk login.`
    );
  };

  const handleDeleteStaff = async (user) => {
    if (user.email === PRIMARY_SUPER_ADMIN_EMAIL) {
      notify.warning("Akun Super Admin utama tidak dapat dihapus.");
      return;
    }
    const confirmed = await notify.confirm({
      title: "Hapus Akun Staf Admin?",
      text: `Akun "${user.name}" (${user.email}) akan dihapus permanen dan tidak bisa login kembali.`,
      confirmText: "Ya, Hapus Akun",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      users: (prev.users || []).filter((item) => item.id !== user.id),
      auditLogs: appendAuditLog(prev, {
        action: "HAPUS_STAF_ADMIN",
        entity: "Pengguna",
        target: user.name,
        detail: `Menghapus akun staf internal ${user.email} (${ROLE_META[user.role]?.label || user.role}).`,
      }),
    }));
    notify.success(`Akun ${user.name} berhasil dihapus.`);
  };

  const handleChangeRole = async (user, nextRole) => {
    if (user.role === nextRole) return;
    if (user.email === PRIMARY_SUPER_ADMIN_EMAIL) {
      notify.warning("Peran Super Admin utama tidak dapat diubah.");
      return;
    }
    const confirmed = await notify.confirm({
      title: "Ubah Peran Pengguna?",
      text: `Peran "${user.name}" (${user.email}) akan diubah menjadi ${ROLE_META[nextRole]?.label || nextRole}.`,
      confirmText: "Ubah Peran",
      cancelText: "Batal",
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      users: prev.users.map((item) =>
        item.id === user.id ? { ...item, role: nextRole } : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "UBAH_PERAN_PENGGUNA",
        entity: "Pengguna",
        target: user.name,
        detail: `Mengubah peran ${user.email} dari ${user.role} menjadi ${nextRole}.`,
      }),
    }));
    notify.success(
      `Peran ${user.name} diubah menjadi ${ROLE_META[nextRole]?.label}.`
    );
  };

  const handleToggleBlock = async (user) => {
    if (user.email === PRIMARY_SUPER_ADMIN_EMAIL) {
      notify.warning("Akun Super Admin utama tidak dapat diblokir.");
      return;
    }
    const isBlocked = user.status === "DIBLOKIR";
    const confirmed = await notify.confirm({
      title: isBlocked ? "Aktifkan Kembali Akun?" : "Blokir Akun Ini?",
      text: isBlocked
        ? `Akun "${user.name}" akan diaktifkan kembali dan bisa login seperti biasa.`
        : `Akun "${user.name}" akan diblokir dan seluruh sesi aktifnya dicabut.`,
      confirmText: isBlocked ? "Aktifkan Akun" : "Blokir Akun",
      cancelText: "Batal",
      danger: !isBlocked,
    });
    if (!confirmed) return;

    update((prev) => ({
      ...prev,
      users: prev.users.map((item) =>
        item.id === user.id
          ? { ...item, status: isBlocked ? "AKTIF" : "DIBLOKIR" }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: isBlocked ? "AKTIFKAN_PENGGUNA" : "BLOKIR_PENGGUNA",
        entity: "Pengguna",
        target: user.name,
        detail: isBlocked
          ? `Mengaktifkan kembali akun ${user.email}.`
          : `Memblokir akun ${user.email}.`,
      }),
    }));
    notify.success(
      isBlocked ? `${user.name} telah diaktifkan.` : `${user.name} telah diblokir.`
    );
  };

  const financeCount = internalUsers.filter((u) => u.role === "ADMIN_KEUANGAN").length;
  const blockedCount = users.filter((u) => u.status === "DIBLOKIR").length;

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
            Tim Admin Internal
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {internalUsers.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Super Admin, Keuangan, Operasional
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-emerald-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Admin Keuangan
          </p>
          <p className="text-2xl font-black text-emerald-800 mt-1 tabular-nums">
            {financeCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Pencairan, Refund, Rekening &amp; Infaq
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
            Pengguna Publik
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {publicUsers.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {publicUsers.filter((u) => u.role === "ADMIN_EVENT").length} Admin EO •{" "}
            {publicUsers.filter((u) => u.role === "PEMBELI").length} Pembeli
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-rose-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Akun Diblokir
          </p>
          <p className="text-2xl font-black text-rose-700 mt-1 tabular-nums">
            {blockedCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Akses login dicabut sementara
          </p>
        </div>
      </div>

      {/* Tab Switcher + CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Kategori manajemen pengguna"
          className="flex flex-wrap gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "internal"}
            onClick={() => handleTabChange("internal")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
              tab === "internal"
                ? "bg-brand-700 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Tim Admin Internal</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                tab === "internal"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {internalUsers.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "public"}
            onClick={() => handleTabChange("public")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
              tab === "public"
                ? "bg-brand-700 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Pengguna Publik (EO &amp; Pembeli)</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                tab === "public"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {publicUsers.length}
            </span>
          </button>
        </div>

        {tab === "internal" && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            rounded="xl"
            onClick={() => setAddModalOpen(true)}
            leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
          >
            Tambah Staf Admin
          </Button>
        )}
      </div>

      {/* Main Table Card */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full md:w-80">
            <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "internal"
                  ? "Cari nama staf, email, divisi..."
                  : "Cari nama, email, kota..."
              }
              className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <FormSelect
              name="userRoleFilter"
              value={roleFilter}
              onValueChange={setRoleFilter}
              className="w-full sm:w-44"
              options={
                tab === "internal"
                  ? [
                      { value: "ALL", label: "Semua Peran Admin" },
                      { value: "SUPER_ADMIN", label: "Super Admin" },
                      { value: "ADMIN_KEUANGAN", label: "Admin Keuangan" },
                      { value: "ADMIN_OPERASIONAL", label: "Admin Operasional" },
                    ]
                  : [
                      { value: "ALL", label: "Semua Peran Publik" },
                      { value: "PEMBELI", label: "Pembeli" },
                      { value: "ADMIN_EVENT", label: "Admin EO" },
                    ]
              }
            />
            <FormSelect
              name="userStatusFilter"
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-36"
              options={[
                { value: "ALL", label: "Semua Status" },
                { value: "AKTIF", label: "Aktif" },
                { value: "DIBLOKIR", label: "Diblokir" },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto -mx-5 px-5 sm:-mx-6 sm:px-6">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                <th className="pb-3 pr-4 font-bold">
                  {tab === "internal" ? "Staf Admin" : "Pengguna"}
                </th>
                <th className="pb-3 pr-4 font-bold">
                  {tab === "internal" ? "Divisi & Penempatan" : "Kota & Bergabung"}
                </th>
                {tab === "public" && (
                  <th className="pb-3 pr-4 font-bold">Pesanan</th>
                )}
                <th className="pb-3 pr-4 font-bold">Peran Akses</th>
                <th className="pb-3 pr-4 font-bold">Status</th>
                <th className="pb-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((user) => {
                const roleMeta = ROLE_META[user.role] || ROLE_META.PEMBELI;
                const isPrimarySuperAdmin = user.email === PRIMARY_SUPER_ADMIN_EMAIL;

                return (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-slate-900">{user.name}</p>
                        {isPrimarySuperAdmin && (
                          <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[9px] font-extrabold text-purple-700 ring-1 ring-purple-200">
                            Utama
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {user.email} • {user.phone}
                      </p>
                    </td>

                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <p className="font-semibold text-slate-700">
                        {tab === "internal"
                          ? user.division || roleMeta.label
                          : user.city}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {tab === "internal"
                          ? `${user.city || "-"} • Sejak ${user.joinedAt}`
                          : `Sejak ${user.joinedAt}`}
                      </p>
                    </td>

                    {tab === "public" && (
                      <td className="py-3.5 pr-4 font-semibold text-slate-700 whitespace-nowrap">
                        {user.ordersCount} transaksi
                      </td>
                    )}

                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      {isPrimarySuperAdmin ? (
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold ${roleMeta.cls}`}
                        >
                          {roleMeta.label}
                        </span>
                      ) : tab === "internal" ? (
                        <FormSelect
                          name={`role-${user.id}`}
                          value={user.role}
                          onValueChange={(nextRole) =>
                            handleChangeRole(user, nextRole)
                          }
                          className="w-44"
                          options={INTERNAL_ADMIN_ROLE_IDS.map((roleId) => ({
                            value: roleId,
                            label: ROLE_META[roleId].label,
                          }))}
                        />
                      ) : (
                        <FormSelect
                          name={`role-${user.id}`}
                          value={user.role}
                          onValueChange={(nextRole) =>
                            handleChangeRole(user, nextRole)
                          }
                          className="w-36"
                          options={[
                            { value: "PEMBELI", label: "Pembeli" },
                            { value: "ADMIN_EVENT", label: "Admin EO" },
                          ]}
                        />
                      )}
                    </td>

                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      {user.status === "AKTIF" ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                          Diblokir
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-3">
                        {!isPrimarySuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleToggleBlock(user)}
                            className={`text-xs font-bold hover:underline cursor-pointer ${
                              user.status === "DIBLOKIR"
                                ? "text-emerald-600"
                                : "text-amber-700"
                            }`}
                          >
                            {user.status === "DIBLOKIR" ? "Aktifkan" : "Blokir"}
                          </button>
                        )}
                        {tab === "internal" && !isPrimarySuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(user)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={tab === "public" ? 6 : 5}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    Tidak ada data pengguna yang cocok dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Matriks Hak Akses RBAC (tampil di tab Tim Admin Internal) */}
      {tab === "internal" && (
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200">
              <Shield className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                Matriks Pemisahan Wewenang (RBAC)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Menjamin prinsip pemisahan tugas antara pengelolaan operasional event dan otorisasi keuangan/pencairan dana.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto -mx-5 px-5 sm:-mx-6 sm:px-6">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4 font-bold">Modul &amp; Kewenangan</th>
                  {INTERNAL_ADMIN_ROLE_IDS.map((roleId) => (
                    <th
                      key={roleId}
                      className="py-3 px-3 text-center font-bold whitespace-nowrap"
                    >
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${ROLE_META[roleId].cls}`}
                      >
                        {ROLE_META[roleId].label}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PERMISSION_MATRIX.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <p className="font-bold text-slate-900">{row.module}</p>
                      <p className="text-[11px] text-slate-500">{row.detail}</p>
                    </td>
                    {INTERNAL_ADMIN_ROLE_IDS.map((roleId) => {
                      const allowed = Boolean(row.roles[roleId]);
                      return (
                        <td key={roleId} className="py-3 px-3 text-center">
                          {allowed ? (
                            <span
                              aria-label="Diizinkan"
                              className="mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          ) : (
                            <span
                              aria-label="Tidak diizinkan"
                              className="mx-auto inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-400"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <AddStaffModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSubmit={handleAddStaff}
        existingEmails={users.map((u) => u.email)}
      />
    </div>
  );
}
