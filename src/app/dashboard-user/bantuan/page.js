"use client";

import { useEffect, useState } from "react";
import { useRequireRole } from "@/lib/useRequireRole";
import { authFetch, getToken } from "@/lib/authClient";
import { loadBuyerOrders, getOrderStatus } from "../_data/orders";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";

const STATUS_LABELS = { DIAJUKAN: "Diajukan", DIPROSES: "Diproses", DISETUJUI: "Disetujui", DITOLAK: "Ditolak" };

export default function BuyerHelpPage() {
  const { user } = useRequireRole("buyer");
  const [orders, setOrders] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [orderId, setOrderId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    loadBuyerOrders(user?.email).then((items) => { if (active) setOrders(items); }).catch(() => {});
    if (getToken()) authFetch("/api/dashboard-user/refund", { cache: "no-store" }).then((response) => response.json()).then((data) => { if (active) setRefunds(data.refunds || []); }).catch(() => {});
    return () => { active = false; };
  }, [user]);

  const eligibleOrders = orders.filter(
    (order) =>
      getOrderStatus(order) === "Berhasil" &&
      (!order.refundStatus || order.refundStatus === "DITOLAK") &&
      !["TANPA_REFUND", null, undefined].includes(order.event?.refundPolicy)
  );
  const submitRefund = async (event) => {
    event.preventDefault();
    setError("");
    if (!orderId) return setError("Pilih pesanan yang ingin diajukan refund.");
    if (reason.trim().length < 10) return setError("Alasan refund minimal 10 karakter.");
    if (!getToken()) return setError("Masuk dengan akun server untuk mengajukan refund.");
    setLoading(true);
    try {
      const response = await authFetch("/api/dashboard-user/refund", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, reason }) });
      const result = await response.json();
      if (!response.ok) return setError(result.error || "Refund belum dapat diajukan.");
      setRefunds((current) => [result.refund, ...current]);
      loadBuyerOrders(user?.email).then(setOrders).catch(() => {});
      setReason("");
      setOrderId("");
      await notify.success("Pengajuan refund diterima.");
    } catch {
      setError("Refund belum dapat diajukan. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return <div className="max-w-3xl">
    <p className="text-sm font-bold text-brand-700">Pusat bantuan</p>
    <h1 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">Refund &amp; Bantuan</h1>
    <p className="mt-2 text-sm text-slate-500">Ajukan refund sesuai kebijakan acara atau hubungi tim bantuan.</p>

    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <h2 className="text-lg font-extrabold">Ajukan refund</h2>
      <p className="mt-1 text-sm text-slate-500">Pengajuan akan diperiksa sesuai kebijakan penyelenggara.</p>
      {!getToken() && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Pengajuan refund tersedia setelah akun terhubung ke server.</p>}
      <form onSubmit={submitRefund} className="mt-5 space-y-4">
        <FormSelect
          name="orderId"
          label="Pesanan"
          value={orderId}
          onValueChange={setOrderId}
          placeholder="Pilih pesanan"
          options={eligibleOrders.map((order) => ({
            value: String(order.id),
            label: `${order.event?.title || order.id} · ${order.number || order.id}`,
          }))}
        />
        <label className="block text-sm font-bold">Alasan refund<textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={4} maxLength={1000} placeholder="Ceritakan alasan pengajuan refund" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" /></label>
        {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
        <Button type="submit" isLoading={loading}>Ajukan refund</Button>
      </form>
    </section>

    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><h2 className="font-extrabold">Status pengajuan</h2>{refunds.length ? <ul className="mt-3 divide-y divide-slate-100">{refunds.map((refund) => <li key={refund.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span>{refund.pesanan?.event?.nama || `Pesanan ${refund.pesananId}`}</span><span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">{STATUS_LABELS[refund.status] || "Diajukan"}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Belum ada pengajuan refund.</p>}</section>

    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><h2 className="font-extrabold">Pertanyaan umum</h2><details className="mt-3 border-b border-slate-100 py-3"><summary className="cursor-pointer text-sm font-bold">Bagaimana refund diproses?</summary><p className="mt-2 text-sm text-slate-500">Pengajuan diperiksa berdasarkan kebijakan refund yang tercantum pada acara.</p></details><details className="border-b border-slate-100 py-3"><summary className="cursor-pointer text-sm font-bold">Berapa lama saya mendapat kabar?</summary><p className="mt-2 text-sm text-slate-500">Status pengajuan akan diperbarui di halaman ini setelah ditinjau.</p></details><details className="py-3"><summary className="cursor-pointer text-sm font-bold">Di mana saya bisa bertanya?</summary><p className="mt-2 text-sm text-slate-500">Hubungi tim LMI Event dan sertakan nomor pesananmu.</p></details><Button href="/hubungi-kami" variant="outline" size="sm" className="mt-3">Hubungi kami</Button></section>
    <p className="mt-5 text-xs text-slate-500">Refund untuk pesanan demo browser tidak dapat diajukan. Gunakan pesanan yang tersimpan pada akun server.</p>
  </div>;
}
