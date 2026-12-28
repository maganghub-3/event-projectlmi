"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { HeartHandshake, Tag, Trash2 } from "lucide-react";
import Navbar from "@/app/landing/Navbar";
import Icon from "@/app/landing/Icon";
import SiteFooter from "@/components/layout/site-footer";
import BookingSteps from "@/components/booking/booking-steps";
import BookingCountdown from "@/components/booking/booking-countdown";
import MobileBottomBar from "@/components/booking/mobile-bottom-bar";
import BrandedLoader from "@/components/layout/branded-loader";
import ServerPaymentPanel from "./_components/server-payment-panel";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckoutSkeleton } from "@/components/ui/skeleton";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import notify from "@/lib/sweetalert";
import { isOptimizableImageSrc } from "@/lib/image-utils";
import {
  createPesananApi,
  formatEventDateRange,
  getPublicEventBySlug,
  mapCheckoutPaymentMethod,
  validatePromoCodeApi,
} from "@/features/events/api";
import { checkoutSchema } from "@/lib/schemas/checkout";
import { resolveLandingEventBySlug } from "@/lib/public-event-store";
import {
  availableTickets,
  cancelOrder,
  completeOrder,
  consumeExpiredDraft,
  getLatestDraft,
  getOrder,
  updateOrderInfaq,
  updateOrderPromo,
} from "@/lib/booking-store";
import { getSession } from "@/lib/session";
import { getToken } from "@/lib/authClient";
import { identityLabel } from "@/constants/identity";
import { genderLabel } from "@/lib/schemas/pemesan";
import {
  getBuyerOrders,
  getOrderStatus,
  invalidateBuyerOrdersCache,
  loadBuyerOrderDetail,
} from "@/app/dashboard-user/_data/orders";

const MONTH_NAMES = {
  JAN: "Januari", FEB: "Februari", MAR: "Maret", APR: "April",
  MEI: "Mei", JUN: "Juni", JUL: "Juli", AGU: "Agustus",
  SEP: "September", OKT: "Oktober", NOV: "November", DES: "Desember",
};

const PAYMENT_METHODS = [
  { id: "qris", label: "QRIS", desc: "BCA, GoPay, OVO, DANA, ShopeePay", icon: "link" },
  { id: "va-bca", label: "Virtual Account BCA", desc: "Transfer bank", icon: "creditCard" },
  { id: "ewallet", label: "E-Wallet", desc: "GoPay / OVO / DANA", icon: "wallet" },
];

function formatRupiah(value) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

function formatDate(event) {
  return `${event.day} ${MONTH_NAMES[event.month] || event.month} ${event.year}`;
}

export default function CheckoutView() {
  const router = useRouter();
  const [order, setOrder] = useState(null);
  const [event, setEvent] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [paidOrder, setPaidOrder] = useState(null);
  const [resumedOrder, setResumedOrder] = useState(null);
  const [serverCreated, setServerCreated] = useState(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoChecking, setPromoChecking] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const expiredHandledRef = useRef(false);

  const sessionSnapshot = getSession();
  const hasBuyerToken = Boolean(
    getToken() && sessionSnapshot?.roles?.includes("buyer")
  );

  const form = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      paymentMethod: "qris",
    },
  });

  useEffect(() => {
    let active = true;
    async function initialize() {
      const requestedOrderId = new URLSearchParams(window.location.search).get("orderId");
      const draft = requestedOrderId ? getOrder(requestedOrderId) : getLatestDraft();
      const session = getSession();
      if (requestedOrderId && session?.demo && !draft) {
        const exampleOrder = getBuyerOrders(session.email).find((item) => item.id === requestedOrderId);
        if (!exampleOrder || getOrderStatus(exampleOrder) !== "Menunggu pembayaran") {
          if (active) { setInvalid(true); setLoading(false); }
          return;
        }
        if (active) {
          setResumedOrder({
            ...exampleOrder,
            payment: exampleOrder.payment || { metode: exampleOrder.paymentMethod, referensiGateway: "VA-CONTOH-654321" },
          });
          setLoading(false);
        }
        return;
      }
      if (requestedOrderId) {
        if (!draft && getToken() && /^\d+$/.test(requestedOrderId)) {
          try {
            const serverOrder = await loadBuyerOrderDetail(requestedOrderId);
            const isExpired =
              !serverOrder ||
              serverOrder.status !== "MENUNGGU" ||
              (serverOrder.expiresAt &&
                new Date(serverOrder.expiresAt).getTime() <= Date.now());
            if (isExpired) {
              if (active) { setInvalid(true); setLoading(false); }
              return;
            }
            if (active) { setResumedOrder(serverOrder); setLoading(false); }
            return;
          } catch {
            if (active) { setInvalid(true); setLoading(false); }
            return;
          }
        }
        const belongsToBuyer = draft?.buyer?.email?.toLowerCase() === session?.email?.toLowerCase();
        const isExpired = draft?.expiresAt && new Date(draft.expiresAt).getTime() <= Date.now();
        if (!draft || !belongsToBuyer || draft.status !== "pending_payment" || isExpired) {
          if (active) { setInvalid(true); setLoading(false); }
          return;
        }
      }
      if (!draft) {
        const expired = !requestedOrderId ? consumeExpiredDraft() : null;
        if (expired?.eventSlug) {
          notify.warning("Waktu sesi pemesanan 10 menit telah habis. Silakan pesan ulang.");
          router.replace(`/event/${expired.eventSlug}`);
          return;
        }
        if (active) setLoading(false);
        return;
      }

      const ticketCount = Math.max(0, Number(draft.qty || 0)) * Number(draft.ticketCount || 1);
      const hasAddons = Array.isArray(draft.addons) && draft.addons.length > 0;
      const foundEvent =
        resolveLandingEventBySlug(draft.eventSlug) ||
        (await getPublicEventBySlug(draft.eventSlug).catch(() => null));
      if (!active) return;
      const hasBuyer =
        Boolean(draft.buyer?.name) &&
        Boolean(draft.buyer?.phone) &&
        Boolean(draft.buyer?.email) &&
        Boolean(draft.buyer?.identityNumber);
      const completeDetails =
        hasBuyer &&
        (ticketCount === 0
          ? hasAddons
          : draft.attendees?.length === ticketCount &&
            draft.attendees.every(
              (person) =>
                person.name &&
                person.phone &&
                person.email &&
                person.identityNumber &&
                person.gender
            ));

      if (
        !foundEvent ||
        (ticketCount > 0 && ticketCount > availableTickets(foundEvent)) ||
        !completeDetails
      ) {
        if (active) setLoading(false);
        router.replace("/checkout/pemesan");
        return;
      }

      if (active) {
        setOrder(draft);
        setEvent(foundEvent);
        setAttendees(draft.attendees);
        setPromoInput(draft.promoCode || "");
        setLoading(false);
      }
    }
    initialize();
    return () => { active = false; };
  }, [router]);

  const handleSessionExpire = () => {
    if (!order || !event || paying || paidOrder || expiredHandledRef.current) return;
    expiredHandledRef.current = true;
    cancelOrder(order.id);
    notify.warning("Waktu sesi pemesanan 10 menit telah habis. Silakan pesan ulang.");
    router.replace(`/event/${event.slug}`);
  };

  const resolvedBackendIds = useMemo(() => {
    const rawEventId = order?.eventId ?? event?.id;
    const eventId = Number(rawEventId);
    const matchedType =
      (event?.ticketTypes || []).find((t) => t.id === order?.ticketTypeId) || null;
    const rawKategoriId =
      order?.kategoriTiketId ??
      matchedType?.kategoriTiketId ??
      (typeof order?.ticketTypeId === "string" && order.ticketTypeId.startsWith("kt-")
        ? order.ticketTypeId.slice(3)
        : null);
    const rawBundlingId =
      order?.paketBundlingId ??
      matchedType?.paketBundlingId ??
      (typeof order?.ticketTypeId === "string" && order.ticketTypeId.startsWith("pb-")
        ? order.ticketTypeId.slice(3)
        : null);
    const kategoriTiketId = Number(rawKategoriId);
    const paketBundlingId = Number(rawBundlingId);
    const isBackendTicketOrder =
      Number.isInteger(eventId) &&
      eventId > 0 &&
      Number(order?.qty || 0) > 0 &&
      Number.isInteger(kategoriTiketId) &&
      kategoriTiketId > 0;
    return {
      isBackendTicketOrder,
      eventId: isBackendTicketOrder ? eventId : null,
      kategoriTiketId: isBackendTicketOrder ? kategoriTiketId : null,
      paketBundlingId:
        Number.isInteger(paketBundlingId) && paketBundlingId > 0
          ? paketBundlingId
          : null,
    };
  }, [event, order]);

  const handleApplyPromo = async () => {
    if (!order || !resolvedBackendIds.eventId || promoChecking) return;
    const code = promoInput.trim();
    if (!code) {
      setPromoError("Masukkan kode promo terlebih dahulu.");
      return;
    }
    setPromoChecking(true);
    setPromoError("");
    try {
      const res = await validatePromoCodeApi(
        resolvedBackendIds.eventId,
        code,
        order.subtotal ?? Number(order.unitPrice || 0) * Number(order.qty || 1)
      );
      const discount = Number(res?.potongan || 0);
      const updated = updateOrderPromo(order.id, {
        promoCode: res?.kodePromo?.kode || code,
        discount,
      });
      if (updated) setOrder(updated);
      notify.success(`Kode promo "${res?.kodePromo?.kode || code}" diterapkan!`);
    } catch (err) {
      setPromoError(err?.message || "Kode promo tidak valid.");
    } finally {
      setPromoChecking(false);
    }
  };

  const handleRemovePromo = () => {
    if (!order) return;
    const updated = updateOrderPromo(order.id, { promoCode: "", discount: 0 });
    if (updated) setOrder(updated);
    setPromoInput("");
    setPromoError("");
  };

  const onSubmit = async (values) => {
    if (!order || !event || paying) return;

    const ticketCount = Math.max(0, Number(order.qty || 0)) * Number(order.ticketCount || 1);
    if (ticketCount > 0 && ticketCount > availableTickets(event)) {
      notify.error("Sisa tiket sudah berkurang. Silakan pesan ulang.");
      router.push(`/event/${event.slug}/tiket`);
      return;
    }

    if (resolvedBackendIds.isBackendTicketOrder) {
      if (!hasBuyerToken) {
        const goLogin = await notify.confirm({
          title: "Masuk Akun Pembeli Diperlukan",
          text:
            "Saat ini server mewajibkan akun Pembeli untuk memproses pembayaran dan menyimpan riwayat tiket. Masuk sekarang? (Pesananmu tetap tersimpan.)",
          confirmText: "Masuk / Daftar",
          cancelText: "Nanti",
        });
        if (goLogin) {
          router.push("/authentication/login?redirect=/checkout");
        }
        return;
      }

      setPaying(true);
      try {
        const buyer = order.buyer || attendees[0] || {};
        const payload = {
          eventId: resolvedBackendIds.eventId,
          items: [
            {
              kategoriTiketId: resolvedBackendIds.kategoriTiketId,
              jumlah: Number(order.qty || 1),
              paketBundlingId: resolvedBackendIds.paketBundlingId,
            },
          ],
          metodePembayaran: mapCheckoutPaymentMethod(values.paymentMethod),
          donasi: Number(order.infaq || 0),
          ...(order.promoCode ? { kodePromo: order.promoCode } : {}),
          namaPembeli: buyer.name,
          emailPembeli: buyer.email,
          teleponPembeli: buyer.phone,
        };

        const result = await createPesananApi(payload);
        cancelOrder(order.id);
        invalidateBuyerOrdersCache();

        if (result?.payment?.redirectUrl) {
          window.open(result.payment.redirectUrl, "_blank", "noopener,noreferrer");
        }

        setServerCreated({
          pesanan: result.pesanan,
          pembayaran: result.pembayaran,
          payment: result.payment,
          attendees,
        });
        notify.success("Pesanan berhasil dibuat! Selesaikan pembayaranmu.");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          notify.error(
            "Sesi pembeli belum aktif. Masuk dengan akun Pembeli terlebih dahulu."
          );
        } else {
          notify.error(err?.message || "Gagal memproses pesanan ke server.");
        }
      } finally {
        setPaying(false);
      }
      return;
    }

    setPaying(true);
    await new Promise((resolve) => setTimeout(resolve, 750));
    const completed = completeOrder(
      order.id,
      order.buyer || attendees[0],
      values.paymentMethod,
      attendees
    );
    setPaidOrder(completed);
    setPaying(false);
    notify.success("Pembayaran berhasil! E-ticket kamu sudah tersedia.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans selection:bg-brand-200 selection:text-brand-900">
      {paying && (
        <BrandedLoader
          mode="overlay"
          label="Memproses pembayaran..."
          sublabel="Sedang menerbitkan e-ticket untuk pesananmu"
        />
      )}
      <Navbar />

      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-5 sm:py-8 pb-36 lg:pb-16">
        {loading ? (
          <CheckoutSkeleton />
        ) : serverCreated ? (
          <ServerPaymentPanel
            pesanan={serverCreated.pesanan}
            payment={serverCreated.payment}
            event={event}
            eventTitle={event?.title}
            attendees={serverCreated.attendees}
            onPaidSuccess={() => {
              router.push("/dashboard-user/tiket");
            }}
            onCancelSuccess={() => {
              router.push("/dashboard-user/pesanan");
            }}
          />
        ) : resumedOrder ? (
          <ServerPaymentPanel
            pesanan={resumedOrder}
            payment={{
              reference: resumedOrder.payment?.referensiGateway || null,
              expiresAt: resumedOrder.expiresAt,
              instructions: [
                "Klik tombol Bayar via Midtrans untuk melanjutkan pembayaran pesanan ini.",
              ],
            }}
            event={resumedOrder.event}
            eventTitle={resumedOrder.event?.title}
            onPaidSuccess={() => {
              router.push("/dashboard-user/tiket");
            }}
            onCancelSuccess={() => {
              router.push("/dashboard-user/pesanan");
            }}
          />
        ) : paidOrder && event ? (
          /* ---------- SUKSES ---------- */
          <>
            <div className="mt-6">
              <BookingSteps current={4} />
            </div>

            <section className="mt-4 overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-sm">
              <div className="bg-linear-to-r from-emerald-500 to-emerald-600 px-6 py-8 text-center text-white">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/20">
                  <Icon name="check" className="h-8 w-8" />
                </span>
                <h1 className="mt-3 text-2xl font-black sm:text-3xl">Pembayaran Berhasil!</h1>
                <p className="mt-1 text-sm text-white/85">
                  {paidOrder.tickets?.length > 0
                    ? `E-ticket untuk "${event.title}" sudah siap.`
                    : `Bukti pesanan merchandise untuk "${event.title}" sudah siap.`}
                </p>
              </div>

              <div className="p-6 sm:p-8">
                <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs sm:grid-cols-2 sm:text-sm">
                  <div>
                    <p className="font-bold text-slate-400">Nomor Pesanan</p>
                    <p className="mt-0.5 font-mono font-extrabold text-slate-900">{paidOrder.id}</p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-400">Total Dibayar</p>
                    <p className="mt-0.5 font-black text-brand-700">{formatRupiah(paidOrder.total)}</p>
                    {Number(paidOrder.infaq) > 0 && (
                      <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                        Termasuk infaq kebaikan {formatRupiah(paidOrder.infaq)}
                        {paidOrder.infaqProgram?.title
                          ? ` (${paidOrder.infaqProgram.title})`
                          : ""}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-slate-400">Dikirim ke Pemesan</p>
                    <p className="mt-0.5 font-semibold text-slate-800">{paidOrder.buyer?.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {paidOrder.buyer?.email} • {paidOrder.buyer?.phone}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-400">Metode</p>
                    <p className="mt-0.5 font-semibold text-slate-800">
                      {PAYMENT_METHODS.find((m) => m.id === paidOrder.paymentMethod)?.label}
                    </p>
                  </div>
                </div>

                {Array.isArray(paidOrder.attendees) && paidOrder.attendees.length > 0 && (
                <div className="mt-4 space-y-3">
                  {paidOrder.attendees.map((person, index) => (
                    <div key={index} className="rounded-2xl border border-slate-200 p-5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Pemegang Tiket {index + 1}
                      </p>
                      <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                        <div>
                          <p className="font-bold text-slate-400">Nama Lengkap</p>
                          <p className="mt-0.5 font-semibold text-slate-800">{person.name}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400">Jenis Kelamin</p>
                          <p className="mt-0.5 font-semibold text-slate-800">
                            {genderLabel(person.gender)}
                          </p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400">Nomor WhatsApp</p>
                          <p className="mt-0.5 font-semibold text-slate-800">{person.phone}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400">Email</p>
                          <p className="mt-0.5 font-semibold text-slate-800">{person.email}</p>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="font-bold text-slate-400">Identitas</p>
                          <p className="mt-0.5 font-semibold text-slate-800">
                            {identityLabel(person.identityType)} • {person.identityNumber || "-"}
                          </p>
                        </div>
                        {Array.isArray(paidOrder.includedItems) &&
                          paidOrder.includedItems.length > 0 && (
                            <div className="sm:col-span-2">
                              <p className="font-bold text-slate-400">
                                Merchandise Termasuk
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                {paidOrder.includedItems.map((merch) => (
                                  <span
                                    key={merch.id}
                                    className="inline-flex rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700"
                                  >
                                    {merch.name}:{" "}
                                    {person?.merchChoices?.[merch.id] || "-"}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        {Array.isArray(paidOrder.attendeeFields) &&
                          paidOrder.attendeeFields.map((field) => {
                            const ans = person?.customAnswers?.[field.id];
                            if (!ans) return null;
                            return (
                              <div key={field.id}>
                                <p className="font-bold text-slate-400">{field.label}</p>
                                <p className="mt-0.5 font-semibold text-slate-800">{ans}</p>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  ))}
                </div>
                )}

                {Array.isArray(paidOrder.addons) && paidOrder.addons.length > 0 && (
                  <div className="mt-5 rounded-2xl border border-brand-200 bg-brand-50/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-brand-800">
                        Merchandise Add-On (Tunjukkan Kode di Booth Merch)
                      </p>
                      {paidOrder.merchCode && (
                        <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-brand-700 ring-1 ring-brand-200">
                          {paidOrder.merchCode}
                        </span>
                      )}
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                      {paidOrder.addons.map((item, idx) => (
                        <li
                          key={`${item.addonId || idx}-${item.variant || ""}`}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span className="font-semibold">
                            {item.name}
                            {item.variant ? ` (${item.variant})` : ""} ×{item.qty}
                            <span className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                              {item.pickupMode === "DELIVERY" ? "Pengiriman" : "Ambil di Venue"}
                            </span>
                          </span>
                          <span className="font-bold text-slate-900 tabular-nums">
                            {formatRupiah(Number(item.price || 0) * Number(item.qty || 0))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {Array.isArray(paidOrder.tickets) && paidOrder.tickets.length > 0 && (
                  <>
                    <h2 className="mt-6 text-sm font-extrabold text-slate-900">
                      E-Ticket ({paidOrder.tickets.length})
                    </h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {paidOrder.tickets.map((code, index) => (
                        <div
                          key={code}
                          className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/50 p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                                Tiket {index + 1}
                              </p>
                              <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900">
                                {event.title}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {formatDate(event)} • {event.time}
                              </p>
                            </div>
                            <Icon name="ticket" className="h-5 w-5 shrink-0 text-brand-600" />
                          </div>
                          <p className="mt-3 border-t border-dashed border-brand-200 pt-2 font-mono text-xs font-bold text-slate-700">
                            {code}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/dashboard-user/tiket"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-extrabold text-white shadow-md shadow-brand-600/20 transition hover:bg-brand-700"
                  >
                    Buka Tiket Saya
                    <Icon name="arrowRight" className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/pesanan"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                  >
                    Lihat Pesanan Saya
                  </Link>
                  <Link
                    href="/#event"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                  >
                    Cari Event Lain
                  </Link>
                </div>
              </div>
            </section>
          </>
        ) : invalid ? (
          <div className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
            <Icon name="alert" className="mx-auto h-10 w-10 text-amber-600" />
            <h1 className="mt-3 text-lg font-extrabold text-slate-900">Pesanan tidak valid</h1>
            <p className="mt-1 text-sm text-slate-600">
              Sisa tiket sudah berubah atau event tidak ditemukan. Silakan pesan ulang.
            </p>
            <Link
              href="/#event"
              className="mt-4 inline-flex rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-700"
            >
              Lihat Event
            </Link>
          </div>
        ) : !order || !event ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Icon name="ticket" className="mx-auto h-12 w-12 text-slate-300" />
            <h1 className="mt-3 text-lg font-extrabold text-slate-900">Belum ada pesanan</h1>
            <p className="mt-1 text-sm text-slate-500">
              Pilih event dan klik &ldquo;Pesan Tiket&rdquo; untuk memulai pemesanan.
            </p>
            <Link
              href="/#event"
              className="mt-4 inline-flex rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-700"
            >
              Jelajahi Event
            </Link>
          </div>
        ) : (
          /* ---------- PEMBAYARAN ---------- */
          <>
            <div className="flex items-center justify-between gap-2">
              <Link
                href="/checkout/infaq"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline shrink-0"
              >
                <Icon name="arrowLeft" className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Kembali</span>
                <span className="hidden sm:inline">Kembali ke Infaq Kebaikan</span>
              </Link>

              <div className="hidden lg:block">
                <BookingCountdown
                  expiresAt={order.expiresAt}
                  onExpire={handleSessionExpire}
                />
              </div>
            </div>

            <div className="mt-3.5">
              <BookingSteps current={3} />
            </div>

            <div className="mt-5">
              <h1 className="text-xl font-black tracking-tight text-slate-900 sm:text-3xl">
                Pembayaran Tiket
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                Pilih metode pembayaran untuk menyelesaikan pesananmu.
              </p>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start">
              <Form {...form}>
                <form id="checkout-form" onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5 lg:col-span-7">
                  <section className="rounded-3xl border border-slate-200/80 bg-white p-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                        <Icon name="creditCard" className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900">Metode Pembayaran</h2>
                        <p className="text-xs text-slate-500">Pilih satu metode pembayaran.</p>
                      </div>
                    </div>

                    <FormField
                      control={form.control}
                      name="paymentMethod"
                      render={({ field }) => (
                        <FormItem className="mt-4">
                          <FormControl>
                            <RadioGroup
                              value={field.value}
                              onValueChange={field.onChange}
                              className="space-y-2 gap-0"
                            >
                              {PAYMENT_METHODS.map((method) => (
                                <label
                                  key={method.id}
                                  htmlFor={`payment-${method.id}`}
                                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${
                                    field.value === method.id
                                      ? "border-brand-400 bg-brand-50/60"
                                      : "border-slate-200 hover:border-brand-200"
                                  }`}
                                >
                                  <RadioGroupItem
                                    id={`payment-${method.id}`}
                                    value={method.id}
                                  />
                                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-brand-600">
                                    <Icon name={method.icon} className="h-4 w-4" />
                                  </span>
                                  <span className="flex-1">
                                    <span className="block text-sm font-bold text-slate-900">{method.label}</span>
                                    <span className="block text-[11px] text-slate-500">{method.desc}</span>
                                  </span>
                                </label>
                              ))}
                            </RadioGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </section>

                  {/* Ringkasan Infaq Kebaikan yang dipilih (tautan ubah ke /checkout/infaq) */}
                  <section className="rounded-3xl border border-slate-200/80 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                          <HeartHandshake className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-extrabold text-slate-900">
                              Infaq Kebaikan
                            </h2>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                              Opsional
                            </span>
                          </div>
                          {Number(order.infaq) > 0 ? (
                            <>
                              <p className="mt-0.5 text-xs font-bold text-emerald-700 tabular-nums">
                                +{formatRupiah(order.infaq)}
                                {order.infaqProgram?.title
                                  ? ` • ${order.infaqProgram.title}`
                                  : ""}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                Disalurkan melalui Lembaga Manajemen Infaq (LMI).
                              </p>
                            </>
                          ) : (
                            <p className="mt-0.5 text-xs text-slate-500">
                              Belum ditambahkan. Kamu bisa menyertakan infaq sebelum membayar.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href="/checkout/infaq"
                          className="inline-flex items-center rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100"
                        >
                          {Number(order.infaq) > 0 ? "Ubah" : "Tambah Infaq"}
                        </Link>
                        {Number(order.promoDiscount || 0) > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Promo ({order.promoCode})</span>
                          <span className="font-bold tabular-nums">
                            -{formatRupiah(order.promoDiscount)}
                          </span>
                        </div>
                      )}
                      {Number(order.infaq) > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = updateOrderInfaq(order.id, 0, null);
                              if (updated) {
                                setOrder(updated);
                                notify.toast("Infaq kebaikan dihapus dari pesanan.");
                              }
                            }}
                            aria-label="Hapus infaq kebaikan"
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* Kode Promo (tersambung ke POST /api/kode-promo/validate) */}
                  {resolvedBackendIds.isBackendTicketOrder && (
                    <section className="rounded-3xl border border-slate-200/80 bg-white p-5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                          <Tag className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <h2 className="text-sm font-extrabold text-slate-900">
                            Kode Promo
                          </h2>
                          <p className="text-[11px] text-slate-500">
                            Masukkan kode voucher jika ada untuk mendapatkan potongan harga.
                          </p>
                        </div>
                      </div>

                      {order.promoCode ? (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                          <div>
                            <span className="font-mono font-extrabold">
                              {order.promoCode}
                            </span>{" "}
                            diterapkan · Potongan{" "}
                            <strong>-{formatRupiah(order.promoDiscount || 0)}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={handleRemovePromo}
                            className="font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      ) : (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Input
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value.toUpperCase());
                              if (promoError) setPromoError("");
                            }}
                            placeholder="Contoh: HEMAT20"
                            className="h-10 flex-1 min-w-44 rounded-xl text-xs font-mono uppercase"
                            aria-label="Kode promo"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            rounded="xl"
                            isLoading={promoChecking}
                            onClick={handleApplyPromo}
                            className="h-10"
                          >
                            Terapkan
                          </Button>
                        </div>
                      )}
                      {promoError && (
                        <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">
                          {promoError}
                        </p>
                      )}
                    </section>
                  )}

                  {resolvedBackendIds.isBackendTicketOrder ? (
                    !hasBuyerToken ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                        <p className="flex-1 min-w-52 leading-relaxed">
                          <strong>Masuk sebagai Pembeli diperlukan:</strong> untuk menyimpan
                          riwayat pesanan &amp; e-ticket QR ke akun Anda, masuk terlebih dahulu
                          sebelum membayar.
                        </p>
                        <Button
                          href="/authentication/login?redirect=/checkout"
                          variant="primary"
                          size="sm"
                          rounded="xl"
                        >
                          Masuk / Daftar
                        </Button>
                      </div>
                    ) : (
                      <div className="rounded-3xl border border-brand-200 bg-brand-50/70 p-4 text-[11px] leading-relaxed text-brand-900">
                        <strong>Pembayaran Terintegrasi:</strong> pesanan dan e-ticket QR akan
                        langsung tersimpan di akun Anda dan diproses melalui Midtrans.
                      </div>
                    )
                  ) : (
                    <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-relaxed text-amber-800">
                      <strong>Catatan simulasi:</strong> pesanan khusus merchandise atau acara
                      lokal belum tersimpan ke server dan hanya tercatat di browser ini.
                    </div>
                  )}
                </form>
              </Form>

              <aside className="lg:col-span-5">
                <div className="lg:sticky lg:top-24 space-y-4">
                  <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
                    <h2 className="text-sm font-extrabold text-slate-900">Ringkasan Pesanan</h2>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{order.id}</p>

                    <div className="mt-4 flex gap-3">
                      <div className="relative flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-tr from-brand-800 via-brand-600 to-indigo-500 text-white/80">
                        {event.image ? (
                          <Image
                            src={event.image}
                            alt={event.alt || event.title}
                            fill
                            sizes="96px"
                            unoptimized={!isOptimizableImageSrc(event.image)}
                            className="object-cover"
                          />
                        ) : (
                          <Icon name="ticket" className="h-6 w-6" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold leading-snug text-slate-900">{event.title}</p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {formatEventDateRange(event)} • {event.time}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">{event.venue}</p>
                        <p className="mt-1 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                          {Number(order.qty || 0) > 0
                            ? `${order.ticketTypeName} • ${order.qty} paket`
                            : "Merchandise Saja"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs">
                      {Number(order.qty || 0) > 0 && (
                        <div className="flex justify-between text-slate-500">
                          <span>{order.ticketTypeName} × {order.qty} paket</span>
                          <span className="font-semibold text-slate-700">
                            {formatRupiah(
                              order.subtotal ??
                                order.total - Number(order.infaq || 0) - Number(order.addonsSubtotal || 0)
                            )}
                          </span>
                        </div>
                      )}
                      {Array.isArray(order.addons) && order.addons.length > 0 && (
                        <div className={`space-y-1 ${Number(order.qty || 0) > 0 ? "border-t border-slate-100 pt-2" : ""}`}>
                          <div className="flex justify-between text-slate-500">
                            <span>Merchandise Add-On</span>
                            <span className="font-semibold text-slate-700 tabular-nums">
                              {formatRupiah(
                                order.addonsSubtotal ??
                                  order.addons.reduce(
                                    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
                                    0
                                  )
                              )}
                            </span>
                          </div>
                          <ul className="space-y-0.5 text-[11px] text-slate-400">
                            {order.addons.map((item, idx) => (
                              <li key={`${item.addonId || idx}-${item.variant || ""}`}>
                                • {item.name}
                                {item.variant ? ` (${item.variant})` : ""} ×{item.qty}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {Number(order.promoDiscount || 0) > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Promo ({order.promoCode})</span>
                          <span className="font-bold tabular-nums">
                            -{formatRupiah(order.promoDiscount)}
                          </span>
                        </div>
                      )}
                      {Number(order.infaq) > 0 && (
                        <div className="flex items-start justify-between gap-2 text-emerald-700">
                          <div className="min-w-0">
                            <span className="block font-semibold">Infaq kebaikan</span>
                            {order.infaqProgram?.title && (
                              <span className="block text-[11px] text-emerald-600/90">
                                {order.infaqProgram.title}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 font-bold tabular-nums">
                            +{formatRupiah(order.infaq)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-500">
                        <span>Biaya layanan</span>
                        <span className="font-bold text-emerald-600">
                          {resolvedBackendIds.isBackendTicketOrder
                            ? "Sesuai platform"
                            : "Gratis"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-4">
                      <span className="text-xs font-bold text-slate-500">Total Pembayaran</span>
                      <span className="text-xl font-black text-brand-700">{formatRupiah(order.total)}</span>
                    </div>

                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {attendees.length > 0
                          ? "Data pemesan & pemegang tiket"
                          : "Data pemesan merchandise"}
                      </p>
                      <p className="text-xs font-bold text-slate-800">
                        Pemesan: {order.buyer?.name || attendees[0]?.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {order.buyer?.email || attendees[0]?.email}
                        {attendees.length > 0 ? ` • ${attendees.length} pemegang tiket` : " • Tanpa tiket masuk"}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-center gap-4 text-xs font-bold">
                      <Link
                        href="/checkout/pemesan"
                        className="text-brand-700 hover:underline"
                      >
                        Ubah detail pemesan
                      </Link>
                      <span className="text-slate-300" aria-hidden="true">
                        •
                      </span>
                      <Link
                        href="/checkout/infaq"
                        className="text-emerald-700 hover:underline"
                      >
                        {Number(order.infaq) > 0 ? "Ubah infaq" : "Tambah infaq"}
                      </Link>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    form="checkout-form"
                    variant="primary"
                    size="lg"
                    rounded="2xl"
                    fullWidth
                    isLoading={paying || form.formState.isSubmitting}
                    className="hidden lg:inline-flex py-4 text-sm font-extrabold"
                  >
                    Bayar {formatRupiah(order.total)}
                  </Button>
                </div>
              </aside>
            </div>

            {/* Sticky Bottom Bar Mobile: Batas Waktu + Total Bayar + Tombol Kembali & Bayar */}
            <MobileBottomBar
              priceLabel="Total Bayar"
              priceValue={formatRupiah(order.total)}
              ctaLabel={paying || form.formState.isSubmitting ? "Memproses..." : "Bayar Sekarang"}
              formId="checkout-form"
              backHref="/checkout/pemesan"
              disabled={paying || form.formState.isSubmitting}
              expiresAt={order.expiresAt}
              onExpire={handleSessionExpire}
            />
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
