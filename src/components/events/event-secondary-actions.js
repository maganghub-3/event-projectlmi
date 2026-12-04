"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";
import { addEventToDeviceCalendar } from "@/lib/event-calendar";
import {
  getFavoritesServerSnapshot,
  getFavoritesSnapshot,
  isEventFavorite,
  subscribeFavorites,
  toggleFavoriteEvent,
} from "@/lib/favorite-events";

export default function EventSecondaryActions({
  event,
  formattedDate,
  formattedTime,
}) {
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef(null);

  const favorites = useSyncExternalStore(
    subscribeFavorites,
    getFavoritesSnapshot,
    getFavoritesServerSnapshot
  );
  const isFav = isEventFavorite(favorites, event);

  useEffect(() => {
    if (!shareMenuOpen) return undefined;
    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShareMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setShareMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [shareMenuOpen]);

  const getEventUrl = () => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/event/${event.slug}`;
  };

  const handleAddToCalendar = () => {
    setShareMenuOpen(false);
    const result = addEventToDeviceCalendar(event, getEventUrl());
    if (result.target === "apple") {
      notify.toast(
        result.mode === "ios-native"
          ? "Membuka Apple Calendar..."
          : "File kalender (.ics) diunduh. Buka file untuk menambahkan ke kalender Anda."
      );
      return;
    }
    notify.toast("Membuka Google Calendar...");
  };

  const handleCopyLink = async () => {
    const url = getEventUrl();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("input");
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      notify.toast("Tautan acara berhasil disalin.");
      setTimeout(() => setCopied(false), 2200);
    } catch {
      notify.error("Gagal menyalin tautan. Salin langsung dari bilah alamat browser.");
    }
    setShareMenuOpen(false);
  };

  const handleShareWhatsapp = () => {
    const url = getEventUrl();
    const displayTime = formattedTime || event.time;
    const lines = [
      `Yuk datang ke ${event.title}!`,
      formattedDate ? `Tanggal: ${formattedDate}${displayTime ? ` (${displayTime})` : ""}` : "",
      event.venue ? `Lokasi: ${event.venue}${event.city ? `, ${event.city}` : ""}` : "",
      url,
    ].filter(Boolean);
    const waUrl = `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setShareMenuOpen(false);
  };

  const handleToggleFavorite = () => {
    const nextFav = toggleFavoriteEvent(event);
    notify.toast(
      nextFav
        ? `"${event.title}" disimpan ke favoritmu!`
        : "Dihapus dari favorit."
    );
  };

  return (
    <div
      ref={containerRef}
      className="relative mt-4 border-t border-slate-100 pt-4"
    >
      <div className="grid grid-cols-3 gap-2">
        {/* Tambahkan ke kalender (otomatis mendeteksi perangkat) */}
        <button
          type="button"
          onClick={handleAddToCalendar}
          title="Tambahkan ke kalender perangkat Anda"
          className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50/70 px-2 py-2.5 text-[11px] font-bold text-slate-600 transition hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700 cursor-pointer"
        >
          <Icon name="calendar" className="h-4 w-4 shrink-0" />
          <span className="truncate">Kalender</span>
        </button>

        {/* Bagikan */}
        <button
          type="button"
          aria-expanded={shareMenuOpen}
          aria-haspopup="menu"
          onClick={() => setShareMenuOpen((prev) => !prev)}
          className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-bold transition cursor-pointer ${
            shareMenuOpen || copied
              ? "border-brand-300 bg-brand-50 text-brand-700"
              : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700"
          }`}
        >
          <Icon name={copied ? "check" : "share"} className="h-4 w-4 shrink-0" />
          <span className="truncate">{copied ? "Tersalin" : "Bagikan"}</span>
        </button>

        {/* Simpan (favorit) */}
        <button
          type="button"
          aria-pressed={isFav}
          onClick={handleToggleFavorite}
          className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-bold transition cursor-pointer ${
            isFav
              ? "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
              : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-rose-200 hover:bg-rose-50/50 hover:text-rose-600"
          }`}
        >
          <Icon
            name={isFav ? "heartFilled" : "heart"}
            className="h-4 w-4 shrink-0"
          />
          <span className="truncate">{isFav ? "Disimpan" : "Simpan"}</span>
        </button>
      </div>

      {/* Menu Bagikan */}
      {shareMenuOpen && (
        <div
          role="menu"
          aria-label="Pilihan bagikan"
          className="mt-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-900/10"
        >
          <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Bagikan acara
          </p>
          <button
            type="button"
            role="menuitem"
            onClick={handleCopyLink}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
          >
            <Icon name="link" className="h-4 w-4 shrink-0 text-brand-600" />
            <span>Salin tautan</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleShareWhatsapp}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
          >
            <Icon name="chat" className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Bagikan ke WhatsApp</span>
          </button>
        </div>
      )}
    </div>
  );
}
