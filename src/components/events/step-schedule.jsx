"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";
import { Field, fieldClass } from "./form-field";
import { DateTimePicker } from "@/components/ui/date-picker";
import { FormSelect } from "@/components/ui/form-select";
import {
  TIMEZONES,
  localInputToUtc,
  utcToLocalInput,
} from "@/lib/schemas/event-wizard";
import {
  extractMapUrlFromInput,
  isShortMapLink,
  parseMapCoordinates,
} from "@/lib/public-event-store";
import { resolveGoogleMapsShortLink } from "@/app/dashboard-eo/event/resolve-map-action";

export default function StepSchedule({ form, onChange, errors = {}, onClearError }) {
  const [resolvingMap, setResolvingMap] = useState(false);
  const timezone = form.timezone || "Asia/Jakarta";
  const set = (key, value) => {
    onChange({ [key]: value });
    onClearError?.(key);
  };
  const setTime = (key, value) => {
    onChange({ [key]: value ? localInputToUtc(value, timezone) : "" });
    onClearError?.(key);
  };
  const isOffline = form.format !== "ONLINE";
  const isOnline = form.format !== "OFFLINE";

  const handleMapUrlChange = (value) => {
    const cleaned = extractMapUrlFromInput(value);
    if (!cleaned) {
      onChange({ mapUrl: "", latitude: "", longitude: "" });
      onClearError?.("mapUrl");
      return;
    }

    const coords = parseMapCoordinates(cleaned);
    if (coords) {
      const isEmbedOrLong = /\/maps\/embed/i.test(cleaned) || cleaned.length > 255;
      onChange({
        mapUrl: isEmbedOrLong
          ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}`
          : cleaned,
        latitude: String(coords.lat),
        longitude: String(coords.lng),
      });
      onClearError?.("mapUrl");
      return;
    }

    onChange({ mapUrl: cleaned, latitude: "", longitude: "" });
    onClearError?.("mapUrl");
  };

  const handleResolveMapUrl = async ({ notifyResult = false } = {}) => {
    const raw = extractMapUrlFromInput(form.mapUrl);
    if (!raw) return;

    const coords = parseMapCoordinates(raw);
    if (coords) {
      const isEmbedOrLong = /\/maps\/embed/i.test(raw) || raw.length > 255;
      onChange({
        mapUrl: isEmbedOrLong
          ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}`
          : raw,
        latitude: String(coords.lat),
        longitude: String(coords.lng),
      });
      if (notifyResult) notify.toast("Titik lokasi berhasil dibaca.");
      return;
    }

    if (!isShortMapLink(raw)) {
      if (notifyResult) {
        notify.warning(
          "Tautan belum memuat koordinat titik lokasi. Salin link bagikan atau embed langsung dari Google Maps."
        );
      }
      return;
    }

    if (resolvingMap) return;
    setResolvingMap(true);
    try {
      const result = await resolveGoogleMapsShortLink(raw);
      if (result?.ok && Number.isFinite(result.lat) && Number.isFinite(result.lng)) {
        onChange({
          mapUrl: `https://www.google.com/maps?q=${result.lat},${result.lng}`,
          latitude: String(result.lat),
          longitude: String(result.lng),
        });
        notify.toast("Titik lokasi dari Google Maps berhasil dibaca.");
      } else if (notifyResult) {
        notify.warning(
          result?.error ||
            "Short link belum bisa diurai otomatis. Coba salin tautan Google Maps atau kode embed dari browser."
        );
      }
    } catch {
      if (notifyResult) {
        notify.warning(
          "Gagal mengurai short link. Coba lagi atau tempel tautan Google Maps dari browser."
        );
      }
    } finally {
      setResolvingMap(false);
    }
  };

  const detectedCoords = (() => {
    const parsed = parseMapCoordinates(form.mapUrl);
    if (parsed) return parsed;
    const lat = form.latitude !== "" && form.latitude != null ? Number(form.latitude) : NaN;
    const lng = form.longitude !== "" && form.longitude != null ? Number(form.longitude) : NaN;
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
    return null;
  })();

  const previewEmbedUrl = detectedCoords
    ? `https://www.google.com/maps?q=${detectedCoords.lat}%2C${detectedCoords.lng}&z=16&output=embed&hl=id`
    : null;

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field id="event-start" label="Mulai acara" required error={errors.startAt}>
        {({ describedBy, invalid }) => (
          <DateTimePicker
            id="event-start"
            name="event-start"
            value={utcToLocalInput(form.startAt, timezone)}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(value) => setTime("startAt", value)}
          />
        )}
      </Field>

      <Field id="event-end" label="Selesai acara" required error={errors.endAt}>
        {({ describedBy, invalid }) => (
          <DateTimePicker
            id="event-end"
            name="event-end"
            value={utcToLocalInput(form.endAt, timezone)}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(value) => setTime("endAt", value)}
          />
        )}
      </Field>

      <Field
        id="event-timezone"
        label="Zona waktu"
        required
        hint="Waktu disimpan UTC dan ditampilkan sesuai zona ini."
        error={errors.timezone}
        className="sm:col-span-2"
      >
        {({ describedBy, invalid }) => (
          <FormSelect
            id="event-timezone"
            name="timezone"
            value={timezone}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            onChange={(event) => {
              const nextZone = event.target.value;
              const patch = { timezone: nextZone };
              if (form.startAt) {
                patch.startAt = localInputToUtc(
                  utcToLocalInput(form.startAt, timezone),
                  nextZone
                );
              }
              if (form.endAt) {
                patch.endAt = localInputToUtc(
                  utcToLocalInput(form.endAt, timezone),
                  nextZone
                );
              }
              onChange(patch);
            }}
            options={TIMEZONES.map((zone) => ({ value: zone.id, label: zone.label }))}
          />
        )}
      </Field>

      {isOffline && (
        <>
          <Field id="event-venue" label="Nama venue" required error={errors.venueName}>
            {({ describedBy, invalid }) => (
              <input
                id="event-venue"
                type="text"
                value={form.venueName || ""}
                placeholder="Contoh: Bengkel Space SCBD"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={fieldClass(invalid)}
                onChange={(event) => set("venueName", event.target.value)}
              />
            )}
          </Field>

          <Field id="event-city" label="Kota" required error={errors.city}>
            {({ describedBy, invalid }) => (
              <input
                id="event-city"
                type="text"
                value={form.city || ""}
                placeholder="Contoh: Jakarta Selatan"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={fieldClass(invalid)}
                onChange={(event) => set("city", event.target.value)}
              />
            )}
          </Field>

          <Field
            id="event-address"
            label="Alamat lengkap"
            required
            error={errors.address}
            className="sm:col-span-2"
          >
            {({ describedBy, invalid }) => (
              <input
                id="event-address"
                type="text"
                value={form.address || ""}
                placeholder="Nama jalan, nomor, patokan"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={fieldClass(invalid)}
                onChange={(event) => set("address", event.target.value)}
              />
            )}
          </Field>

          <Field
            id="event-map"
            label="Tautan Google Maps"
            hint="Tempel link Google Maps (dari HP, browser, atau embed HTML) — titik peta dibaca otomatis."
            className="sm:col-span-2"
          >
            {({ describedBy }) => (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="event-map"
                  type="text"
                  value={form.mapUrl || ""}
                  placeholder="https://maps.app.goo.gl/..., link Google Maps, atau embed iframe"
                  aria-describedby={describedBy}
                  className={`${fieldClass(false)} flex-1 min-w-52`}
                  onChange={(event) => handleMapUrlChange(event.target.value)}
                  onBlur={() => handleResolveMapUrl({ notifyResult: false })}
                />
                {form.mapUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    className="min-h-11 shrink-0"
                    isLoading={resolvingMap}
                    onClick={() => handleResolveMapUrl({ notifyResult: true })}
                    leftIcon={<Icon name="mapPin" className="h-4 w-4" />}
                  >
                    Ambil titik
                  </Button>
                )}
              </div>
            )}
          </Field>

          {isShortMapLink(form.mapUrl) && !detectedCoords && (
            <div className="sm:col-span-2 rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-[11px] leading-relaxed text-brand-900">
              <p className="font-bold">Tautan singkat Google Maps terdeteksi.</p>
              <p className="mt-1">
                Tekan tombol <strong>Ambil titik</strong> untuk membaca titik lokasi secara
                otomatis dari tautan tersebut.
              </p>
            </div>
          )}

          {previewEmbedUrl && (
            <div className="sm:col-span-2 space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                  <Icon name="check" className="h-3.5 w-3.5" />
                  Titik lokasi akurat terbaca
                </span>
                <a
                  href={`https://www.google.com/maps?q=${detectedCoords.lat},${detectedCoords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline"
                >
                  Buka di Google Maps
                  <Icon name="arrowRight" className="h-3 w-3" />
                </a>
              </div>
              <div className="relative h-48 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <iframe
                  title="Pratinjau titik lokasi acara"
                  src={previewEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="absolute inset-0 h-full w-full border-0"
                />
              </div>
            </div>
          )}
        </>
      )}

      {isOnline && (
        <Field
          id="event-online"
          label="Tautan acara online"
          required
          hint="Tidak ditampilkan di halaman publik."
          error={errors.onlineUrl}
          className="sm:col-span-2"
        >
          {({ describedBy, invalid }) => (
            <input
              id="event-online"
              type="url"
              value={form.onlineUrl || ""}
              placeholder="https://zoom.us/j/..."
              aria-describedby={describedBy}
              aria-invalid={invalid}
              className={fieldClass(invalid)}
              onChange={(event) => set("onlineUrl", event.target.value)}
            />
          )}
        </Field>
      )}

      <Field
        id="event-capacity"
        label="Kapasitas total"
        required
        hint=" Bilangan bulat minimal 1."
        error={errors.capacity}
      >
        {({ describedBy, invalid }) => (
          <input
            id="event-capacity"
            type="number"
            min={1}
            step={1}
            value={form.capacity ?? ""}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            className={fieldClass(invalid)}
            onChange={(event) => set("capacity", Number(event.target.value))}
          />
        )}
      </Field>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[11px] text-slate-500">
        <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        <p>Waktu mulai dan selesai disimpan dalam UTC. Pastikan waktu selesai setelah waktu mulai.</p>
      </div>
    </div>
  );
}
