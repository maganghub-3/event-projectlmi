"use client";

import Icon from "@/app/landing/Icon";
import { normalizeAdmits } from "@/lib/event-tickets";
import {
  isBankAccountVerified,
  isOrganizerApproved,
} from "@/app/dashboard-eo/_data/event-wizard-store";

function makeItems(form, profile, user) {
  const tickets = form.tickets || [];
  const used = tickets.reduce(
    (sum, ticket) => sum + Number(ticket.quota || 0) * normalizeAdmits(ticket.admits),
    0
  );
  const names = new Set(tickets.map((ticket) => String(ticket.name || "").trim().toLowerCase()));

  return [
    {
      id: "info",
      label: "Judul, kategori, dan format terisi",
      done:
        String(form.title || "").trim().length >= 5 &&
        Boolean(form.categoryId) &&
        Boolean(form.format),
      step: 1,
    },
    {
      id: "poster",
      label: "Poster diunggah",
      done: Boolean(form.posterData || form.posterUrl),
      step: 1,
    },
    {
      id: "description",
      label: "Deskripsi minimal 50 karakter",
      done: String(form.description || "").trim().length >= 50,
      step: 1,
    },
    {
      id: "terms",
      label: "Syarat & Ketentuan minimal 30 karakter",
      done: String(form.terms || "").trim().length >= 30,
      step: 1,
    },
    {
      id: "schedule",
      label: "Jadwal, lokasi, dan kapasitas valid",
      done:
        Boolean(form.startAt && form.endAt) &&
        new Date(form.endAt) > new Date(form.startAt) &&
        Number(form.capacity) >= 1 &&
        (form.format === "ONLINE" ||
          (Boolean(form.venueName) && Boolean(form.address) && Boolean(form.city))),
      step: 2,
    },
    {
      id: "tickets",
      label: "Tiket valid dan kapasitas tidak terlampaui",
      done:
        tickets.length > 0 &&
        names.size === tickets.length &&
        used <= Number(form.capacity || 0),
      step: 3,
    },
    {
      id: "refund",
      label: "Kebijakan refund dipilih",
      done: Boolean(form.refundPolicy),
      step: 4,
    },
    {
      id: "agreement",
      label: "Menyetujui Syarat & Ketentuan LMI",
      done: form.agreedToTerms === true,
      step: 5,
    },
    {
      id: "eo",
      label: "Status EO disetujui",
      done: isOrganizerApproved(user, profile),
      step: null,
      href: "/dashboard-eo/profil",
    },
    {
      id: "bank",
      label: "Rekening pencairan terverifikasi",
      done: isBankAccountVerified(profile),
      step: null,
      href: "/dashboard-eo/profil#dokumen",
    },
  ];
}

export default function PublishChecklist({ form, profile, user, onJump }) {
  const items = makeItems(form, profile, user);
  const doneCount = items.filter((item) => item.done).length;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold text-slate-900">Daftar periksa kesiapan</p>
        <span className="text-[11px] font-bold text-brand-700">
          {doneCount} / {items.length}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-linear-to-r from-brand-600 to-brand-500 transition-all"
          style={{ width: `${Math.round((doneCount / items.length) * 100)}%` }}
        />
      </div>
      <ul className="space-y-1.5">
        {items.map((item) => {
          const content = (
            <>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                  item.done ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"
                }`}
              >
                {item.done ? "✓" : "!"}
              </span>
              <span className={item.done ? "text-slate-600" : "font-semibold text-slate-800"}>
                {item.label}
              </span>
              <Icon name="arrowRight" className="ml-auto h-3.5 w-3.5 shrink-0 text-brand-600" />
            </>
          );

          return (
            <li key={item.id}>
              {item.step ? (
                <button
                  type="button"
                  onClick={() => onJump?.(item.step)}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-brand-300 hover:bg-brand-50/40"
                >
                  {content}
                </button>
              ) : (
                <a
                  href={item.href}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-brand-300 hover:bg-brand-50/40"
                >
                  {content}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
