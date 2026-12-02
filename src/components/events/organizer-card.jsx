"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import Icon from "@/app/landing/Icon";
import { Badge } from "@/components/ui/badge";
import { organizerSlug } from "@/lib/slug";
import { VERIFICATION_BADGES } from "@/lib/organizer-profile-config";

function socialLinks(socials = {}) {
  // Bisa berbentuk objek {instagram,tiktok,website} atau array {name,icon,href}.
  if (Array.isArray(socials)) {
    return socials.filter((social) => social && (social.href || social.url)).map((social) => ({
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

function whatsappHref(number) {
  const digits = String(number || "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

/**
 * Kartu "Diselenggarakan oleh" bersama.
 *
 * Hanya menampilkan data publik penyelenggara; data PIC, email akun, rekening,
 * dan dokumen verifikasi tidak pernah muncul. Kontak panitia di tingkat acara
 * (`contactOverride`), jika diisi, menimpa kontak profil.
 */
export default function OrganizerCard({ organizer = {}, contactOverride = {}, className = "" }) {
  const slug = organizer.slug || organizerSlug(organizer.name || "");
  const href = `/penyelenggara/${slug}`;
  const socials = socialLinks(organizer.socials || {});
  const verification = organizer.verification || "";
  const verified = verification === VERIFICATION_BADGES.TERVERIFIKASI || organizer.verified === true;

  // Kontak publik profil; panitia di tingkat acara menimpa.
  const email = (contactOverride.email || contactOverride.contactEmail || "").trim() || organizer.publicEmail || "";
  const whatsapp = (contactOverride.whatsapp || "").trim() || organizer.whatsapp || "";
  const contactName = (contactOverride.name || contactOverride.contactName || "").trim();

  return (
    <div className={`rounded-2xl border border-slate-200/80 bg-white p-5 ${className}`}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Diselenggarakan oleh
      </p>

      <div className="mt-3 flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
          <img
            src={organizer.logo || "/images/lmi-logo.png"}
            alt={`Logo ${organizer.name || "penyelenggara"}`}
            width={48}
            height={48}
            className="h-12 w-12 object-contain"
            onError={(event) => {
              event.currentTarget.src = "/images/lmi-logo.png";
              event.currentTarget.onerror = null;
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-extrabold text-slate-900">
            <Link href={href} className="transition hover:text-brand-700 hover:underline">
              {organizer.name || "Penyelenggara"}
            </Link>
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            {verified && <Badge variant="success">{VERIFICATION_BADGES.TERVERIFIKASI}</Badge>}
            {!verified && verification && <Badge variant="warning">{verification}</Badge>}
            {organizer.kota && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Icon name="mapPin" className="h-3 w-3" /> {organizer.kota}
              </span>
            )}
          </div>
        </div>
      </div>

      {organizer.tagline || organizer.description ? (
        <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
          {organizer.tagline || organizer.description}
        </p>
      ) : null}

      {(contactName || email || whatsapp) && (
        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
          {contactName && <p className="font-semibold text-slate-700">Kontak panitia: {contactName}</p>}
          {email && (
            <a href={`mailto:${email}`} className="flex items-center gap-1.5 transition hover:text-brand-700">
              <Icon name="mail" className="h-3.5 w-3.5" /> {email}
            </a>
          )}
          {whatsapp && (
            <a href={whatsappHref(whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 transition hover:text-brand-700">
              <Icon name="chat" className="h-3.5 w-3.5" /> {whatsapp}
            </a>
          )}
        </div>
      )}

      {socials.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          {socials.map((social) => (
            <a
              key={social.name}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${social.name} ${organizer.name || ""}`.trim()}
              title={social.name}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              <Icon name={social.icon} className="h-4 w-4" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
