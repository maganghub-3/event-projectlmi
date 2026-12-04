// Helper frontend untuk integrasi kalender lintas perangkat:
// - Android & Web: Google Calendar (otomatis membuka aplikasi Google Calendar bila terpasang)
// - iOS (iPhone/iPad) & macOS: Apple Calendar via file .ics / data URI text/calendar
// - Samsung Calendar / Outlook / Desktop: unduh file .ics standar RFC 5545 + Outlook Web

const MONTH_INDEX = {
  JAN: 0,
  FEB: 1,
  MAR: 2,
  APR: 3,
  MEI: 4,
  MAY: 4,
  JUN: 5,
  JUL: 6,
  AGU: 7,
  AUG: 7,
  SEP: 8,
  OKT: 9,
  OCT: 9,
  NOV: 10,
  DES: 11,
  DEC: 11,
};

function parseTimeRange(timeStr = "") {
  const matches = String(timeStr).match(/(\d{1,2})[.:](\d{2})/g) || [];
  const toPair = (token) => {
    const [h, m] = token.split(/[.:]/).map(Number);
    return {
      hour: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 9,
      minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
    };
  };
  if (matches.length >= 2) {
    return { start: toPair(matches[0]), end: toPair(matches[1]) };
  }
  if (matches.length === 1) {
    const start = toPair(matches[0]);
    return {
      start,
      end: { hour: (start.hour + 2) % 24, minute: start.minute },
    };
  }
  return { start: { hour: 9, minute: 0 }, end: { hour: 12, minute: 0 } };
}

const TIMEZONE_OFFSET_HOURS = {
  "Asia/Jakarta": 7,
  "Asia/Makassar": 8,
  "Asia/Jayapura": 9,
  UTC: 0,
};

function resolveTimezoneOffsetHours(event = {}) {
  if (event.timezone && event.timezone in TIMEZONE_OFFSET_HOURS) {
    return TIMEZONE_OFFSET_HOURS[event.timezone];
  }
  const timeText = String(event.time || "").toUpperCase();
  if (/\bWITA\b/.test(timeText)) return 8;
  if (/\bWIT\b/.test(timeText)) return 9;
  if (/\bUTC\b/.test(timeText)) return 0;
  return 7;
}

export function resolveEventDateRange(event = {}) {
  if (event.startAt) {
    const start = new Date(event.startAt);
    if (!Number.isNaN(start.getTime())) {
      const endCandidate = event.endAt ? new Date(event.endAt) : null;
      const end =
        endCandidate &&
        !Number.isNaN(endCandidate.getTime()) &&
        endCandidate > start
          ? endCandidate
          : new Date(start.getTime() + 2 * 60 * 60 * 1000);
      return { start, end };
    }
  }

  const day = Number(event.day) || 1;
  const monthKey = String(event.month || "JAN")
    .trim()
    .slice(0, 3)
    .toUpperCase();
  const month = MONTH_INDEX[monthKey] ?? 0;
  const year = Number(event.year) || new Date().getFullYear();
  const { start: sTime, end: eTime } = parseTimeRange(event.time);

  const offsetHours = resolveTimezoneOffsetHours(event);
  const startUtcMs =
    Date.UTC(year, month, day, sTime.hour, sTime.minute) -
    offsetHours * 60 * 60 * 1000;
  let endUtcMs =
    Date.UTC(year, month, day, eTime.hour, eTime.minute) -
    offsetHours * 60 * 60 * 1000;
  if (endUtcMs <= startUtcMs) {
    endUtcMs = startUtcMs + 2 * 60 * 60 * 1000;
  }

  return {
    start: new Date(startUtcMs),
    end: new Date(endUtcMs),
  };
}

function formatUtcStamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

function escapeIcsText(value = "") {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

// Lipat baris > 75 karakter sesuai RFC 5545 agar kompatibel penuh dengan Apple Calendar & Samsung Calendar.
function foldIcsLine(line) {
  if (line.length <= 75) return line;
  const chunks = [];
  let remaining = line;
  chunks.push(remaining.slice(0, 75));
  remaining = remaining.slice(75);
  while (remaining.length > 0) {
    chunks.push(` ${remaining.slice(0, 74)}`);
    remaining = remaining.slice(74);
  }
  return chunks.join("\r\n");
}

function formatLocation(event = {}) {
  return [event.venue, event.address, event.city].filter(Boolean).join(", ");
}

function formatDetails(event = {}, eventUrl = "") {
  const firstParagraph = Array.isArray(event.description)
    ? event.description[0] || ""
    : String(event.description || "");
  const parts = [];
  if (firstParagraph) parts.push(firstParagraph.slice(0, 240));
  if (eventUrl) parts.push(`Detail acara: ${eventUrl}`);
  return parts.join("\n\n");
}

export function detectCalendarPlatform() {
  if (typeof navigator === "undefined") {
    return { isIOS: false, isIosSafari: false, isAndroid: false, isMacOS: false };
  }
  const ua = navigator.userAgent || "";
  const isTouchMac =
    navigator.platform === "MacIntel" && Number(navigator.maxTouchPoints || 0) > 1;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || isTouchMac;
  const isIosSafari =
    isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isMacOS = !isIOS && /Macintosh|Mac OS X/i.test(ua);
  return { isIOS, isIosSafari, isAndroid, isMacOS };
}

export function buildGoogleCalendarUrl(event, eventUrl = "") {
  const { start, end } = resolveEventDateRange(event);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event?.title || "Acara LMI Event",
    dates: `${formatUtcStamp(start)}/${formatUtcStamp(end)}`,
    details: formatDetails(event, eventUrl),
    location: formatLocation(event),
    ctz: event?.timezone || "Asia/Jakarta",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(event, eventUrl = "") {
  const { start, end } = resolveEventDateRange(event);
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event?.title || "Acara LMI Event",
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    location: formatLocation(event),
    body: formatDetails(event, eventUrl),
  });
  return `https://outlook.live.com/calendar/0/action/compose?${params.toString()}`;
}

export function buildEventIcs(event, eventUrl = "") {
  const { start, end } = resolveEventDateRange(event);
  const uid = `${event?.slug || event?.id || "acara"}@lmievent.id`;
  const title = escapeIcsText(event?.title || "Acara LMI Event");
  const location = escapeIcsText(formatLocation(event));
  const description = escapeIcsText(formatDetails(event, eventUrl));

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LMI Event//Jadwal Acara//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${formatUtcStamp(new Date())}`,
    `DTSTART:${formatUtcStamp(start)}`,
    `DTEND:${formatUtcStamp(end)}`,
    `SUMMARY:${title}`,
    location ? `LOCATION:${location}` : "",
    description ? `DESCRIPTION:${description}` : "",
    eventUrl ? `URL:${eventUrl}` : "",
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT1H",
    `DESCRIPTION:Pengingat: ${title} dimulai dalam 1 jam.`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  return lines.map(foldIcsLine).join("\r\n");
}

// Integrasi kalender perangkat (.ics):
// - Di Safari iOS: memakai data URI text/calendar agar langsung membuka lembar native Apple Calendar.
// - Di Android, iOS Chrome/Firefox, dan Desktop: mengunduh file .ics untuk dibuka di Samsung/Apple/Outlook Calendar.
export function openOrDownloadEventIcs(event, eventUrl = "") {
  const ics = buildEventIcs(event, eventUrl);
  const { isIosSafari } = detectCalendarPlatform();

  if (isIosSafari) {
    const dataUri = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
    window.location.assign(dataUri);
    return { mode: "ios-native" };
  }

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event?.slug || "acara-lmi"}.ics`;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { mode: "download" };
}

// Satu klik otomatis sesuai perangkat pengguna:
// - iOS (iPhone/iPad) & macOS -> Apple Calendar (.ics / lembar native iOS Safari)
// - Android & Desktop lainnya -> Google Calendar (membuka aplikasi Google Calendar di Android)
export function addEventToDeviceCalendar(event, eventUrl = "") {
  const { isIOS, isMacOS } = detectCalendarPlatform();

  if (isIOS || isMacOS) {
    const { mode } = openOrDownloadEventIcs(event, eventUrl);
    return {
      target: "apple",
      mode,
    };
  }

  const googleUrl = buildGoogleCalendarUrl(event, eventUrl);
  window.open(googleUrl, "_blank", "noopener,noreferrer");
  return {
    target: "google",
    mode: "external",
  };
}
