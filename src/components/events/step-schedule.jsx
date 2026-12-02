"use client";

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
import { isShortMapLink, parseMapCoordinates } from "@/lib/public-event-store";

export default function StepSchedule({ form, onChange, errors = {}, onClearError }) {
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

  const resolveMapLink = async () => {
    if (!isShortMapLink(form.mapUrl)) return;
    try {
      const response = await fetch(
        `/api/maps/resolve?url=${encodeURIComponent(form.mapUrl)}`
      );
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Gagal");
      const coords = parseMapCoordinates(data.url);
      onChange({
        mapUrl: data.url,
        ...(coords ? { latitude: String(coords.lat), longitude: String(coords.lng) } : {}),
      });
      notify.toast("Tautan peta berhasil dibaca.");
    } catch {
      notify.error("Gagal membaca short link. Isi koordinat manual.");
    }
  };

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

          <Field id="event-map" label="Tautan peta" hint="Opsional." className="sm:col-span-2">
            {({ describedBy }) => (
              <input
                id="event-map"
                type="url"
                value={form.mapUrl || ""}
                placeholder="https://www.google.com/maps/place/.../@-6.9,107.6,17z/..."
                aria-describedby={describedBy}
                className={fieldClass(false)}
                onChange={(event) => set("mapUrl", event.target.value)}
                onBlur={resolveMapLink}
              />
            )}
          </Field>

          {isShortMapLink(form.mapUrl) && (
            <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800">
              <p className="font-bold">Short link tidak bisa dibaca sebagai koordinat.</p>
              <p className="mt-1">
                Buka link di browser, lalu salin <strong>URL lengkap dari address bar</strong>{" "}
                (biasanya ada <code>/@latitude,longitude/</code>). Atau isi koordinat di bawah.
              </p>
            </div>
          )}

          <Field
            id="event-latitude"
            label="Latitude (opsional)"
            hint="Isi jika memakai short link atau ingin pin lebih tepat."
          >
            {({ describedBy }) => (
              <input
                id="event-latitude"
                type="number"
                step="any"
                value={form.latitude ?? ""}
                placeholder="-6.9175"
                aria-describedby={describedBy}
                className={fieldClass(false)}
                onChange={(event) => set("latitude", event.target.value)}
              />
            )}
          </Field>

          <Field
            id="event-longitude"
            label="Longitude (opsional)"
            hint="Harus diisi bersama latitude."
          >
            {({ describedBy }) => (
              <input
                id="event-longitude"
                type="number"
                step="any"
                value={form.longitude ?? ""}
                placeholder="107.6191"
                aria-describedby={describedBy}
                className={fieldClass(false)}
                onChange={(event) => set("longitude", event.target.value)}
              />
            )}
          </Field>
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
