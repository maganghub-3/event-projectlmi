"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { organizerSlug } from "@/lib/slug";
import { VERIFICATION_BADGES } from "@/lib/organizer-profile-config";
import { CONTACT_ORGANIZER_CONFIG } from "@/constants/contact-organizer";

function socialLinks(socials = {}) {
  // Bisa berbentuk objek {instagram,tiktok,website} atau array {name,icon,href}.
  if (Array.isArray(socials)) {
    return socials
      .filter((social) => social && (social.href || social.url))
      .map((social) => ({
        name: social.name || social.label || "social",
        icon: social.icon || "globe",
        href: social.href || social.url,
      }));
  }
  return [
    {
      name: "Instagram",
      icon: "instagram",
      href: socials.instagram
        ? `https://instagram.com/${String(socials.instagram).replace(/^@/, "")}`
        : "",
    },
    {
      name: "TikTok",
      icon: "tiktok",
      href: socials.tiktok
        ? `https://tiktok.com/${String(socials.tiktok).replace(/^@/, "")}`
        : "",
    },
    { name: "Website", icon: "globe", href: socials.website || "" },
  ].filter((social) => social.href);
}

/**
 * Kartu "Diselenggarakan oleh" untuk halaman publik.
 *
 * - Hanya menampilkan identitas organisasi (logo, nama, kota, deskripsi, lencana Terverifikasi).
 * - Nama orang, alamat email, dan nomor telepon TIDAK PERNAH dicetak sebagai teks.
 * - Alamat email panitia TIDAK PERNAH dikirim lewat props komponen.
 * - Saluran kontak aktif hanya tampil berupa tombol ("Hubungi panitia" dan saluran opsional).
 */
export default function OrganizerCard({
  organizer = {},
  contactChannels = {},
  contactHidden = false,
  contactHiddenReason = "",
  onContactClick,
  className = "",
}) {
  const slug = organizer.slug || organizerSlug(organizer.name || "");
  const organizerHref = slug ? `/penyelenggara/${slug}` : "";
  const socials = socialLinks(organizer.socials || {});
  const verification = organizer.verification || "";
  const verified =
    verification === VERIFICATION_BADGES.TERVERIFIKASI ||
    organizer.verified === true;

  const displayRole =
    (contactChannels.displayRole || "").trim() ||
    CONTACT_ORGANIZER_CONFIG.defaultDisplayRole;
  const whatsappUrl = !contactHidden ? contactChannels.whatsappUrl || "" : "";
  const emailEnabled = !contactHidden && Boolean(contactChannels.emailEnabled);

  return (
    <div
      className={`rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm ${className}`}
    >
      {/* Header Label + Lencana Terverifikasi (dengan tooltip) */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Diselenggarakan oleh
        </p>

        {verified && (
          <span
            title={CONTACT_ORGANIZER_CONFIG.verifiedTooltip}
            aria-label={`Terverifikasi. ${CONTACT_ORGANIZER_CONFIG.verifiedTooltip}`}
            className="group relative inline-flex cursor-help items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200/80"
          >
            <Icon name="checkBadge" className="h-3 w-3 shrink-0" />
            <span>Terverifikasi</span>
            <span
              role="tooltip"
              className="pointer-events-none absolute right-0 bottom-full z-20 mb-2 hidden w-56 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-medium leading-snug text-white shadow-lg group-hover:block"
            >
              {CONTACT_ORGANIZER_CONFIG.verifiedTooltip}
            </span>
          </span>
        )}

        {!verified && verification && (
          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700 ring-1 ring-amber-200/80">
            {verification}
          </span>
        )}
      </div>

      {/* Identitas Organisasi: Logo + Nama + Kota */}
      <div className="mt-3.5 flex items-center gap-3.5">
        <div className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
          <img
            src={organizer.logo || "/images/LMIbiru.png"}
            alt={`Logo penyelenggara ${organizer.name || "LMI Event"}`}
            width={52}
            height={52}
            className="h-full w-full object-cover"
            onError={(event) => {
              event.currentTarget.src = "/images/LMIbiru.png";
              event.currentTarget.className = "h-10 w-10 object-contain";
              event.currentTarget.onerror = null;
            }}
          />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-extrabold text-slate-900">
            {organizerHref ? (
              <Link
                href={organizerHref}
                className="transition hover:text-brand-700 hover:underline"
              >
                {organizer.name || "Penyelenggara"}
              </Link>
            ) : (
              organizer.name || "Penyelenggara"
            )}
          </h3>
          {organizer.kota && (
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <Icon
                name="mapPin"
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
              />
              <span className="truncate">{organizer.kota}</span>
            </p>
          )}
        </div>
      </div>

      {/* Deskripsi Singkat Organisasi */}
      {organizer.tagline || organizer.description ? (
        <p className="mt-3.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
          {organizer.tagline || organizer.description}
        </p>
      ) : null}

      {/* Tautan ke halaman semua acara penyelenggara */}
      {organizerHref && (
        <div className="mt-3">
          <Link
            href={organizerHref}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-700 transition hover:text-brand-800 hover:underline"
          >
            <span>Lihat semua acara</span>
            <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Saluran Kontak (berupa tombol, bukan teks email/telepon) */}
      <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
        {contactHidden ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-500">
            {contactHiddenReason ||
              "Kontak panitia tidak tersedia untuk acara ini."}
          </p>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              rounded="xl"
              fullWidth
              leftIcon={<Icon name="mail" className="h-4 w-4 text-brand-600" />}
              onClick={onContactClick}
              className="border-brand-200 text-brand-700 hover:bg-brand-50"
            >
              Hubungi {displayRole.toLowerCase() === "panitia" ? "panitia" : displayRole}
            </Button>

            {(whatsappUrl || emailEnabled) && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                  >
                    <Icon name="chat" className="h-3.5 w-3.5 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                )}
                {emailEnabled && (
                  <button
                    type="button"
                    onClick={onContactClick}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                  >
                    <Icon name="mail" className="h-3.5 w-3.5 shrink-0" />
                    <span>Email Organisasi</span>
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Media Sosial Organisasi */}
      {socials.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
          {socials.map((social) => (
            <a
              key={social.name}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${social.name} ${organizer.name || ""}`.trim()}
              title={social.name}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              <Icon name={social.icon} className="h-4 w-4" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
