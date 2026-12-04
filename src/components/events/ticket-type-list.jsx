"use client";

import { useRef, useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import { Field, fieldClass } from "./form-field";
import { DateTimePicker } from "@/components/ui/date-picker";
import { FormSelect } from "@/components/ui/form-select";
import {
  formatDateTimeId,
  formatRupiahId,
  normalizeSeriesKey,
  utcToLocalInput,
} from "@/lib/schemas/event-wizard";
import { normalizeAdmits, percentSaving, pricePerPerson, quotaInPeople, ticketStatus } from "@/lib/event-tickets";
import { getBuyerPrice, getNetRevenue, getServiceFee } from "@/lib/platform-fees";
import notify from "@/lib/sweetalert";

const TICKET_FIELD_LABELS = {
  name: "Nama tiket",
  price: "Harga tiket",
  admits: "Berlaku untuk",
  stageGroup: "Seri harga",
  quota: "Kuota tiket",
  maxPerOrder: "Batas beli",
  saleStart: "Mulai jual",
  saleEnd: "Akhir jual",
  description: "Deskripsi tiket",
  paused: "Penjualan tiket",
};

export function simulateNet(price, feePayer) {
  return {
    fee: getServiceFee(price),
    net: getNetRevenue(price, feePayer),
    buyerPrice: getBuyerPrice(price, feePayer),
  };
}

const datePart = (value) => String(value || "").slice(0, 10);

const formatSaleDate = (value, withYear = true) => {
  if (!value) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(`${datePart(value)}T00:00:00Z`));
};

const formatSaleRange = (start, end) => {
  if (!start && !end) return "-";
  if (datePart(start) === datePart(end)) return formatSaleDate(start);
  return `${formatSaleDate(start, false)} \u2013 ${formatSaleDate(end)}`;
};

const nextDay = (value, time = "00:00") => {
  const base = datePart(value)
    ? new Date(`${datePart(value)}T00:00:00Z`)
    : new Date();
  base.setUTCDate(base.getUTCDate() + 1);
  return `${base.toISOString().slice(0, 10)}T${time}`;
};

const today = () => `${new Date().toISOString().slice(0, 10)}T00:00`;

const eventStartDate = (startAt) =>
  startAt
    ? `${new Date(startAt).toISOString().slice(0, 10)}T23:59`
    : nextDay(today());

// Data lama berisi tanggal saja tetap terbaca sebagai datetime-local.
const toDateTimeLocal = (value, endOfDay = false) => {
  const text = String(value || "");
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return `${text}T${endOfDay ? "23:59" : "00:00"}`;
  }
  return text.slice(0, 16);
};



export default function TicketTypeList({ form, onChange, errors = {}, onClearError }) {
  const tickets = form.tickets || [];
  const feePayer = form.feePayer || "PEMBELI";
  const [expanded, setExpanded] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [templateOpen, setTemplateOpen] = useState(false);
  const [stageSeries, setStageSeries] = useState("Umum");
  // Seed dari suffix terbesar yang sudah tersimpan supaya tidak bentrok saat
  // komponen dipasang ulang setelah pindah langkah / reload.
  const idRef = useRef(
    tickets.reduce((max, ticket) => {
      const match = String(ticket.id || "").match(/^tt-local-(\d+)$/);
      return match ? Math.max(max, Number(match[1]) + 1) : max;
    }, 0)
  );
  const makeId = () => {
    const existingIds = new Set(tickets.map((ticket) => ticket.id));
    let id;
    do {
      id = `tt-local-${idRef.current++}`;
    } while (existingIds.has(id));
    return id;
  };

  // Pakai updater agar dua aksi berturut-tidak memakai snapshot tiket lama.
  const setTickets = (next, label) => {
    onChange((current) => {
      const list = typeof next === "function" ? next(current.tickets || []) : next;
      return { tickets: list.map((ticket, index) => ({ ...ticket, sortOrder: index })) };
    }, label);
  };

  const clearRowError = (index, field) =>
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[`${index}.${field}`];
      return next;
    });

  const updateTicket = async (index, patch) => {
    const ticket = tickets[index];
    const firstKey = Object.keys(patch)[0];
    const nextValue = patch[firstKey];
    const sold = Number(ticket?.sold || 0);

    // Aturan yang melanggar ditolak inline, tidak sampai ke dialog.
    if (firstKey === "quota" && Number(nextValue) < sold) {
      setRowErrors((prev) => ({
        ...prev,
        [`${index}.quota`]: `Kuota tidak boleh lebih kecil dari jumlah tiket terjual (${sold}).`,
      }));
      return;
    }

    let consequence = "";
    let confirmText = "Ya, ubah";
    if (firstKey === "quota" && sold > 0 && Number(nextValue) < Number(ticket.quota)) {
      const sisa = Number(nextValue) - sold;
      consequence = `Kuota ${ticket.name} diubah dari ${ticket.quota} menjadi ${nextValue}. Sudah terjual ${sold}, sisa tiket ${sisa}.`;
      confirmText = "Ya, ubah kuota";
    } else if (
      firstKey === "price" &&
      sold > 0 &&
      Number(nextValue) !== Number(ticket.price)
    ) {
      consequence = `Harga ${ticket.name} diubah dari ${formatRupiahId(ticket.price)} menjadi ${formatRupiahId(nextValue)}. Sudah terjual ${sold} tiket.`;
      confirmText = "Ya, ubah harga";
    } else if (firstKey === "saleEnd" && String(nextValue) < String(ticket.saleEnd)) {
      consequence = `Periode jual ${ticket.name} dipersingkat dari ${formatSaleDate(ticket.saleEnd)} menjadi ${formatSaleDate(nextValue)}.`;
      confirmText = "Ya, persingkat periode";
    }

    if (consequence) {
      const agreed = await notify.confirm({
        title: "Perubahan berdampak pada penjualan",
        text: consequence,
        confirmText,
        cancelText: "Batal",
        danger: true,
      });
      if (!agreed) return;
    }

    clearRowError(index, firstKey);
    const detailLabel =
      firstKey === "quota"
        ? `Kuota ${ticket.name} diperbarui menjadi ${nextValue}`
        : firstKey === "price"
          ? `Harga ${ticket.name} diperbarui menjadi ${formatRupiahId(nextValue)}`
          : TICKET_FIELD_LABELS[firstKey] || "Tiket";
    setTickets(
      tickets.map((item, i) => (i === index ? { ...item, ...patch } : item)),
      detailLabel
    );
    onClearError?.(`tickets.${index}.${firstKey}`);
  };

  const newTicket = (patch = {}) => ({
    id: makeId(),
    name: "Tiket Biasa",
    description: "",
    price: 100000,
    quota: 50,
    sold: 0,
    paused: false,
    admits: 1,
    stageGroup: "",
    saleStart: today(),
    saleEnd: eventStartDate(form.startAt),
    maxPerOrder: 4,
    sortOrder: tickets.length,
    ...patch,
  });

  const addFromTemplate = (kind, admits = 2) => {
    let patch = {};
    if (kind === "stage") {
      const series = stageSeries;
      const inSeries = tickets.filter((ticket) => (ticket.stageGroup || "") === series);
      const last = inSeries[inSeries.length - 1];
      const index = inSeries.length;
      patch = {
        name: index === 0 ? "Early Bird" : `Presale ${index}`,
        stageGroup: series,
        admits: 1,
        price: last ? Number(last.price) : 100000,
        saleStart: last ? nextDay(last.saleEnd) : today(),
        saleEnd: eventStartDate(form.startAt),
        quota: 100,
      };
    } else if (kind === "package") {
      patch = {
        name: `Paket ${admits} Orang`,
        admits,
        stageGroup: "",
        price: 100000 * admits,
        quota: 50,
        saleStart: today(),
        saleEnd: eventStartDate(form.startAt),
      };
    }
    setTickets([...tickets, newTicket(patch)]);
    setTemplateOpen(false);
    onClearError?.("tickets");
  };

  const duplicateTicket = (index) => {
    const source = tickets[index];
    const suffix = String(source.name).match(/(\d+)\s*$/);
    const name = suffix
      ? String(source.name).replace(/(\d+)\s*$/, String(Number(suffix[1]) + 1))
      : `${source.name} (Salinan)`;
    const isPackage = normalizeAdmits(source.admits) > 1;
    setTickets([
      ...tickets,
      {
        ...source,
        id: makeId(),
        name,
        sold: 0,
        saleStart: isPackage ? source.saleStart : nextDay(source.saleEnd, "00:00"),
        saleEnd: isPackage ? source.saleEnd : nextDay(nextDay(source.saleEnd), "23:59"),
      },
    ]);
  };

  const togglePause = (index) => {
    const paused = !tickets[index]?.paused;
    updateTicket(index, { paused });
  };

  const removeTicket = async (index) => {
    if (tickets[index]?.sold > 0) {
      notify.error(
        "Tiket yang sudah terjual tidak dapat dihapus. Jeda penjualannya saja jika tidak ingin dijual."
      );
      return;
    }
    const name = tickets[index]?.name || "tiket";
    const confirmed = await notify.confirm({
      title: "Hapus tiket ini?",
      text: `Tiket "${name}" beserta periode jualnya akan dihapus dari acara. Tindakan ini tidak bisa dibatalkan.`,
      confirmText: "Ya, hapus tiket",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    setTickets(tickets.filter((_, i) => i !== index));
    notify.toast(`Tiket "${name}" dihapus.`);
  };

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= tickets.length) return;
    const next = [...tickets];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setTickets(next);
  };

  const seriesOptions = Array.from(
    tickets
      .filter((ticket) => ticket.stageGroup)
      .reduce((map, ticket) => {
        const key = normalizeSeriesKey(ticket.stageGroup);
        if (!map.has(key)) map.set(key, String(ticket.stageGroup).trim());
        return map;
      }, new Map())
      .values()
  );

  const canonicalSeries = (value) => {
    const key = normalizeSeriesKey(value);
    const existing = tickets.find((ticket) => normalizeSeriesKey(ticket.stageGroup) === key);
    return existing ? String(existing.stageGroup).trim() : String(value || "").trim();
  };

  const zoneLabel = form.timezone === "Asia/Makassar" ? "WITA" : form.timezone === "Asia/Jayapura" ? "WIT" : form.timezone === "UTC" ? "UTC" : "WIB";
  const eventDateLabel = form.startAt
    ? formatDateTimeId(form.startAt, form.timezone || "Asia/Jakarta").split(", ")[0]
    : "Jadwal belum diisi";
  const saleMax = form.endAt
    ? utcToLocalInput(form.endAt, form.timezone || "Asia/Jakarta")
    : eventStartDate(form.startAt);

  const capacity = Number(form.capacity || 0);
  const used = tickets.reduce((sum, ticket) => sum + quotaInPeople(ticket), 0);
  const overCapacity = capacity > 0 && used > capacity;
  const totalNet = tickets.reduce(
    (sum, ticket) => sum + simulateNet(ticket.price, feePayer).net * Number(ticket.quota || 0),
    0
  );
  const activeSingles = tickets.filter(
    (ticket) =>
      normalizeAdmits(ticket.admits) === 1 && ticketStatus(ticket) === "Sedang dijual"
  );
  const cheapestSingle = activeSingles.reduce(
    (min, ticket) => Math.min(min, Number(ticket.price)),
    Infinity
  );
  const regularTickets = tickets.filter(
    (ticket) =>
      normalizeAdmits(ticket.admits) === 1 && !/early bird|presale/i.test(ticket.name)
  );
  const activeRegular = regularTickets.filter(
    (ticket) => ticketStatus(ticket) === "Sedang dijual"
  );
  const comparisonTickets = activeRegular.length ? activeRegular : regularTickets;
  const cheapestRegular = comparisonTickets.reduce(
    (min, ticket) => Math.min(min, Number(ticket.price)),
    Infinity
  );

  // Peringatan tidak memblokir, ditempatkan pada kartu tiket terkait.
  const warningsByIndex = tickets.reduce((map, ticket, index) => {
    const list = [];
    if (
      /early bird|presale/i.test(ticket.name) &&
      Number.isFinite(cheapestRegular) &&
      Number(ticket.price) >= cheapestRegular
    ) {
      list.push(
        `Harga ${ticket.name} tidak lebih rendah dari tiket biasa (${formatRupiahId(cheapestRegular)}).`
      );
    }
    if (
      normalizeAdmits(ticket.admits) > 1 &&
      Number.isFinite(cheapestSingle) &&
      pricePerPerson(ticket) >= cheapestSingle
    ) {
      list.push(
        `Paket ini tidak lebih hemat dari tiket biasa (${formatRupiahId(cheapestSingle)}/orang).`
      );
    }
    if (ticket.saleStart && ticket.saleEnd) {
      const duration = Date.parse(ticket.saleEnd) - Date.parse(ticket.saleStart);
      if (duration > 0 && duration < 86_400_000) {
        list.push("Periode jual kurang dari 1 hari.");
      }
    }
    if (list.length) map[index] = list;
    return map;
  }, {});

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-700">
            Kapasitas terpakai <strong className={overCapacity ? "text-rose-600" : "text-brand-700"}>{used.toLocaleString("id-ID")}</strong> / {capacity.toLocaleString("id-ID")} orang
          </span>
          <span className="font-bold text-slate-700">
            Total pendapatan bersih: <strong className="text-emerald-700">{formatRupiahId(totalNet)}</strong>
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full ${overCapacity ? "bg-rose-500" : "bg-gradient-to-r from-brand-600 to-brand-500"}`}
            style={{ width: `${Math.min(100, capacity > 0 ? (used / capacity) * 100 : 0)}%` }}
          />
        </div>
        {overCapacity && (
          <p role="alert" className="mt-2 text-[11px] font-bold text-rose-600">
            Total {used.toLocaleString("id-ID")} orang melebihi kapasitas {capacity.toLocaleString("id-ID")}.
          </p>
        )}
      </section>

      {errors.tickets && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
          {errors.tickets}
        </p>
      )}

      {tickets.map((ticket, index) => {
        const rowKey = `${ticket.id || "ticket"}-${index}`;
        const locked = Number(ticket.sold || 0) > 0;
        const admits = normalizeAdmits(ticket.admits);
        const status = ticketStatus(ticket);
        const isOpen = expanded[rowKey] !== false;
        const { fee, net, buyerPrice } = simulateNet(ticket.price, feePayer);
        const errorFor = (field) =>
          rowErrors[`${index}.${field}`] || errors[`tickets.${index}.${field}`];

        return (
          <section
            key={rowKey}
            className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setExpanded((prev) => ({ ...prev, [rowKey]: prev[rowKey] === false }))
                }
                aria-label={isOpen ? `Lipat tiket ${index + 1}` : `Buka tiket ${index + 1}`}
                aria-expanded={isOpen}
                title={isOpen ? "Lipat kartu tiket" : "Buka kartu tiket"}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-slate-500">
                  <Icon name="chevronDown" className={`h-4 w-4 transition ${isOpen ? "rotate-180" : ""}`} />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-xs font-extrabold text-slate-800">
                      {ticket.name || "Tiket tanpa nama"}
                    </span>
                    {admits > 1 && (
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                        Paket {admits} orang
                      </span>
                    )}
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    Seri: {ticket.stageGroup || "Tanpa seri"}
                  </span>
                </span>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => togglePause(index)}
                  aria-label={ticket.paused ? `Lanjutkan penjualan tiket ${index + 1}` : `Jeda penjualan tiket ${index + 1}`}
                  title={ticket.paused ? "Lanjutkan penjualan" : "Jeda penjualan"}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white"
                >
                  <Icon name={ticket.paused ? "play" : "pause"} className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateTicket(index)}
                  aria-label={`Duplikat tiket ${index + 1}`}
                  title="Duplikat tiket"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-brand-600 transition hover:bg-white"
                >
                  <Icon name="plus" className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Naikkan tiket ${index + 1}`}
                  title="Naikkan urutan"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white disabled:opacity-40"
                >
                  <Icon name="arrowLeft" className="h-4 w-4 rotate-90" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === tickets.length - 1}
                  aria-label={`Turunkan tiket ${index + 1}`}
                  title="Turunkan urutan"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white disabled:opacity-40"
                >
                  <Icon name="arrowRight" className="h-4 w-4 rotate-90" />
                </button>
                <button
                  type="button"
                  onClick={() => removeTicket(index)}
                  aria-label={`Hapus tiket ${index + 1}`}
                  title="Hapus tiket"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-rose-500 transition hover:bg-rose-50"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!isOpen && (
              <div className="space-y-2 rounded-xl bg-white px-3 py-2 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-bold text-slate-800">{formatRupiahId(ticket.price)}</span>
                  <span>
                    {admits > 1
                      ? `${Number(ticket.quota)} paket \u00D7 ${admits} = ${quotaInPeople(ticket)} orang`
                      : `${Number(ticket.quota)} tiket`}
                  </span>
                  <span>{formatSaleRange(ticket.saleStart, ticket.saleEnd)}</span>
                  <span className={`rounded-full px-2 py-0.5 font-bold ${ticket.paused ? "bg-slate-100 text-slate-500" : "bg-brand-50 text-brand-700"}`}>
                    {ticket.paused ? "Dijeda" : status}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-20 shrink-0 font-semibold text-slate-500">
                    Terjual {Number(ticket.sold || 0)} / {Number(ticket.quota || 0)}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{
                        width: `${Math.min(100, (Number(ticket.sold || 0) / Math.max(1, Number(ticket.quota || 0))) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {isOpen && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field id={`ticket-${index}-name`} label="Nama tiket" required error={errorFor("name")}>
                {({ describedBy, invalid }) => (
                  <input
                    id={`ticket-${index}-name`}
                    type="text"
                    value={ticket.name || ""}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    className={fieldClass(invalid)}
                    onChange={(event) => updateTicket(index, { name: event.target.value })}
                  />
                )}
              </Field>

              <Field id={`ticket-${index}-price`} label="Harga" required error={errorFor("price")}>
                {({ describedBy, invalid }) => (
                  <input
                    id={`ticket-${index}-price`}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    disabled={locked}
                    value={formatRupiahId(ticket.price || 0)}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    className={fieldClass(invalid, "disabled:bg-slate-100")}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/\D/g, "");
                      updateTicket(index, { price: Number(digits || 0) });
                    }}
                  />
                )}
              </Field>

              <Field
                id={`ticket-${index}-admits`}
                label="Berlaku untuk (orang)"
                required
                hint="1 = tiket biasa, lebih dari 1 = paket bundling."
                error={errorFor("admits")}
              >
                {({ describedBy, invalid }) => (
                  <input
                    id={`ticket-${index}-admits`}
                    type="number"
                    min={1}
                    max={50}
                    step={1}
                    disabled={locked}
                    value={admits}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    className={fieldClass(invalid, "disabled:bg-slate-100")}
                    onChange={(event) => updateTicket(index, { admits: Number(event.target.value) })}
                  />
                )}
              </Field>

              <Field
                id={`ticket-${index}-series`}
                label="Seri harga"
                hint="Kosong = tidak terikat urutan (cocok untuk paket)."
              >
                {({ describedBy }) => (
                  <>
                    <input
                      id={`ticket-${index}-series`}
                      type="text"
                      list={`series-options-${index}`}
                      value={ticket.stageGroup || ""}
                      placeholder="Pilih atau ketik seri baru"
                      aria-describedby={describedBy}
                      className={fieldClass(false)}
                      onChange={(event) =>
                        updateTicket(index, { stageGroup: canonicalSeries(event.target.value) })
                      }
                    />
                    <datalist id={`series-options-${index}`}>
                      {seriesOptions.map((option) => (
                        <option key={option} value={option} />
                      ))}
                    </datalist>
                  </>
                )}
              </Field>

              <Field id={`ticket-${index}-quota`} label={admits > 1 ? "Kuota (paket)" : "Kuota"} required error={errorFor("quota")}>
                {({ describedBy, invalid }) => (
                  <input
                    id={`ticket-${index}-quota`}
                    type="number"
                    min={Math.max(1, Number(ticket.sold || 0))}
                    step={1}
                    value={ticket.quota ?? 1}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    className={fieldClass(invalid)}
                    onChange={(event) => updateTicket(index, { quota: Number(event.target.value) })}
                  />
                )}
              </Field>

              <Field id={`ticket-${index}-max`} label="Batas beli per pesanan" required error={errorFor("maxPerOrder")}>
                {({ describedBy, invalid }) => (
                  <input
                    id={`ticket-${index}-max`}
                    type="number"
                    min={1}
                    step={1}
                    value={ticket.maxPerOrder ?? 4}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    className={fieldClass(invalid)}
                    onChange={(event) => updateTicket(index, { maxPerOrder: Number(event.target.value) })}
                  />
                )}
              </Field>

              <Field
                id={`ticket-${index}-start`}
                label="Mulai jual"
                required
                hint={`${zoneLabel} · Acara: ${eventDateLabel} · bawaan 00.00`}
                error={errorFor("saleStart")}
              >
                {({ describedBy, invalid }) => (
                  <DateTimePicker
                    id={`ticket-${index}-start`}
                    name={`ticket-${index}-start`}
                    value={toDateTimeLocal(ticket.saleStart)}
                    max={saleMax}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    onChange={(value) => updateTicket(index, { saleStart: value })}
                  />
                )}
              </Field>

              <Field
                id={`ticket-${index}-end`}
                label="Akhir jual"
                required
                hint={`${zoneLabel} · Bawaan 23.59 · maks. acara selesai`}
                error={errorFor("saleEnd")}
              >
                {({ describedBy, invalid }) => (
                  <DateTimePicker
                    id={`ticket-${index}-end`}
                    name={`ticket-${index}-end`}
                    value={toDateTimeLocal(ticket.saleEnd, true)}
                    max={saleMax}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    onChange={(value) => updateTicket(index, { saleEnd: value })}
                  />
                )}
              </Field>

              <Field id={`ticket-${index}-desc`} label="Deskripsi / benefit" hint="Opsional." className="sm:col-span-2">
                {({ describedBy }) => (
                  <textarea
                    id={`ticket-${index}-desc`}
                    rows={2}
                    value={ticket.description || ""}
                    placeholder="Contoh: akses early bird, merchandise"
                    aria-describedby={describedBy}
                    className={fieldClass(false, "min-h-[80px] py-2")}
                    onChange={(event) => updateTicket(index, { description: event.target.value })}
                  />
                )}
              </Field>

              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-3 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>
                    Harga per orang:{" "}
                    <strong className="text-brand-700">{formatRupiahId(pricePerPerson(ticket))}</strong>
                  </span>
                  <span>
                    Kuota: <strong>{Number(ticket.quota)} {admits > 1 ? "paket" : "tiket"} = {quotaInPeople(ticket)} orang</strong>
                  </span>
                  {admits > 1 && Number.isFinite(cheapestSingle) && (
                    <span className="font-bold text-emerald-700">
                      Hemat {percentSaving(ticket, cheapestSingle)}% vs tiket biasa
                    </span>
                  )}
                </div>
              </div>
            </div>}

            <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-3 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Biaya layanan: <strong>{formatRupiahId(fee)}</strong>
                </span>
                <span>
                  Harga dibayar pembeli:{" "}
                  <strong className="text-slate-800">{formatRupiahId(buyerPrice)}</strong>
                </span>
                <span>
                  Pendapatan bersih / unit:{" "}
                  <strong className="text-brand-700">{formatRupiahId(net)}</strong>
                </span>
                <span>
                  Pendapatan bersih untuk kuota ini:{" "}
                  <strong className="text-emerald-700">
                    {formatRupiahId(net * Number(ticket.quota || 0))}
                  </strong>
                </span>
              </div>
              <p className="mt-1 text-slate-500">
                {feePayer === "PEMBELI"
                  ? "Biaya layanan ditanggung pembeli."
                  : "Biaya layanan ditanggung penyelenggara."}
              </p>
            </div>

            {warningsByIndex[index]?.length > 0 && (
              <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3" role="status">
                {warningsByIndex[index].map((warning) => (
                  <li key={warning} className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-800">
                    <span aria-hidden="true">{"\u26A0"}</span>
                    {warning}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Button
            variant="outline"
            rounded="xl"
            className="min-h-[44px]"
            leftIcon={<Icon name="plus" className="h-4 w-4" />}
            onClick={() => setTemplateOpen((prev) => !prev)}
            aria-expanded={templateOpen}
          >
            Tambah tiket
          </Button>
          {templateOpen && (
            <div className="absolute bottom-full left-0 z-10 mb-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
              <button
                type="button"
                className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                onClick={() => addFromTemplate("basic")}
              >
                <Icon name="ticket" className="h-4 w-4" /> Tiket biasa
              </button>
              <div className="px-3 pb-1 pt-1">
                <label htmlFor="stage-series" className="block text-[10px] font-bold text-slate-500">
                  Seri harga untuk tahap
                </label>
                <FormSelect
                  name="stage-series"
                  id="stage-series"
                  value={stageSeries}
                  onChange={(event) => setStageSeries(event.target.value)}
                  options={[
                    { value: "Umum", label: "Umum" },
                    { value: "Presale", label: "Presale" },
                  ]}
                />
              </div>
              <button
                type="button"
                className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                onClick={() => addFromTemplate("stage")}
              >
                <Icon name="clock" className="h-4 w-4" /> Tahap penjualan
              </button>
              {[2, 4, 8].map((count) => (
                <button
                  key={count}
                  type="button"
                  className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                  onClick={() => addFromTemplate("package", count)}
                >
                  <Icon name="users" className="h-4 w-4" /> Paket {count} orang
                </button>
              ))}
              <div className="mt-1 flex items-center gap-2 border-t border-slate-100 px-3 py-2">
                <input
                  id="custom-package-admits"
                  type="number"
                  min={2}
                  max={50}
                  defaultValue={6}
                  aria-label="Jumlah orang paket lainnya"
                  className={fieldClass(false, "min-h-[40px]")}
                />
                <button
                  type="button"
                  className="min-h-[44px] rounded-lg bg-brand-50 px-3 text-xs font-bold text-brand-700"
                  onClick={() =>
                    addFromTemplate(
                      "package",
                      Math.min(50, Math.max(2, Number(document.querySelector("#custom-package-admits")?.value || 2)))
                    )
                  }
                >
                  Pakai
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <section className={`rounded-2xl border bg-white p-4 ${overCapacity ? "border-rose-200" : "border-slate-200"}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className={`font-bold ${overCapacity ? "text-rose-600" : "text-slate-700"}`}>
            Total {used.toLocaleString("id-ID")} orang / kapasitas {capacity.toLocaleString("id-ID")}
          </span>
          <span className="font-bold text-emerald-700">
            Potensi pendapatan bersih: {formatRupiahId(totalNet)}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full ${overCapacity ? "bg-rose-500" : "bg-gradient-to-r from-brand-600 to-brand-500"}`}
            style={{ width: `${Math.min(100, capacity > 0 ? (used / capacity) * 100 : 0)}%` }}
          />
        </div>
      </section>
    </div>
  );
}


