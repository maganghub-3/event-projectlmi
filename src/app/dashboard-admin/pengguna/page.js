"use client";

import { useState } from "react";
import Icon from "@/app/landing/Icon";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import { appendAuditLog, useAdminStore } from "@/data/admin-dashboard-store";

const ROLE_META = {
  PEMBELI: { label: "Pembeli", cls: "bg-slate-100 text-slate-700" },
  ADMIN_EVENT: { label: "Admin EO", cls: "bg-brand-100 text-brand-700" },
  SUPER_ADMIN: { label: "Super Admin", cls: "bg-purple-100 text-purple-700" },
};

export default function AdminUsersPage() {
  const { data, update } = useAdminStore();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const users = data.users || [];

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.city.toLowerCase().includes(q);
    const matchRole = roleFilter === "ALL" || u.role === roleFilter;
    const matchStatus = statusFilter === "ALL" || u.status === statusFilter;
    return matchQuery && matchRole && matchStatus;
  });

  const handleChangeRole = async (user, nextRole) => {
    if (user.role === nextRole) return;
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
    notify.success(`Peran ${user.name} diubah menjadi ${ROLE_META[nextRole]?.label}.`);
  };

  const handleToggleBlock = async (user) => {
    if (user.role === "SUPER_ADMIN") {
      notify.warning("Akun Super Admin utama tidak dapat diblokir.");
      return;
    }
    const isBlocked = user.status === "DIBLOKIR";
    const confirmed = await notify.confirm({
      title: isBlocked ? "Aktifkan Kembali Pengguna?" : "Blokir Akun Pengguna?",
      text: isBlocked
        ? `Akun "${user.name}" akan diaktifkan kembali dan bisa login seperti biasa.`
        : `Akun "${user.name}" akan diblokir dan semua sesi aktifnya dicabut.`,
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
    notify.success(isBlocked ? `${user.name} telah diaktifkan.` : `${user.name} telah diblokir.`);
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Akun</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{users.length}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Pembeli</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {users.filter((u) => u.role === "PEMBELI").length}
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Admin EO</p>
          <p className="text-2xl font-black text-brand-700 mt-1">
            {users.filter((u) => u.role === "ADMIN_EVENT").length}
          </p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-rose-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Diblokir</p>
          <p className="text-2xl font-black text-rose-700 mt-1">
            {users.filter((u) => u.status === "DIBLOKIR").length}
          </p>
        </div>
      </div>

      {/* Main Table Card */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 focus-within:bg-white focus-within:border-brand-500 transition w-full md:w-80">
            <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, kota..."
              className="bg-transparent text-xs outline-none w-full text-slate-800 placeholder-slate-400 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <FormSelect
              name="userRoleFilter"
              value={roleFilter}
              onValueChange={setRoleFilter}
              className="w-full sm:w-40"
              options={[
                { value: "ALL", label: "Semua Peran" },
                { value: "PEMBELI", label: "Pembeli" },
                { value: "ADMIN_EVENT", label: "Admin EO" },
                { value: "SUPER_ADMIN", label: "Super Admin" },
              ]}
            />
            <FormSelect
              name="userStatusFilter"
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-40"
              options={[
                { value: "ALL", label: "Semua Status" },
                { value: "AKTIF", label: "Aktif" },
                { value: "DIBLOKIR", label: "Diblokir" },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px]">
                <th className="pb-3 font-bold">Pengguna</th>
                <th className="pb-3 font-bold">Kota & Bergabung</th>
                <th className="pb-3 font-bold">Pesanan</th>
                <th className="pb-3 font-bold">Peran Akses</th>
                <th className="pb-3 font-bold">Status</th>
                <th className="pb-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((user) => {
                const roleMeta = ROLE_META[user.role] || ROLE_META.PEMBELI;
                return (
                  <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5">
                      <p className="font-bold text-slate-900">{user.name}</p>
                      <p className="text-[11px] text-slate-400">{user.email} • {user.phone}</p>
                    </td>
                    <td className="py-3.5 whitespace-nowrap">
                      <p className="font-semibold text-slate-700">{user.city}</p>
                      <p className="text-[11px] text-slate-400">Sejak {user.joinedAt}</p>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-700 whitespace-nowrap">
                      {user.ordersCount} transaksi
                    </td>
                    <td className="py-3.5 whitespace-nowrap">
                      {user.role === "SUPER_ADMIN" ? (
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold ${roleMeta.cls}`}>
                          {roleMeta.label}
                        </span>
                      ) : (
                        <FormSelect
                          name={`role-${user.id}`}
                          value={user.role}
                          onValueChange={(nextRole) => handleChangeRole(user, nextRole)}
                          className="w-36"
                          options={[
                            { value: "PEMBELI", label: "Pembeli" },
                            { value: "ADMIN_EVENT", label: "Admin EO" },
                            { value: "SUPER_ADMIN", label: "Super Admin" },
                          ]}
                        />
                      )}
                    </td>
                    <td className="py-3.5 whitespace-nowrap">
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
                      {user.role !== "SUPER_ADMIN" && (
                        <button
                          type="button"
                          onClick={() => handleToggleBlock(user)}
                          className={`text-xs font-bold hover:underline ${
                            user.status === "DIBLOKIR" ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {user.status === "DIBLOKIR" ? "Aktifkan" : "Blokir"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
