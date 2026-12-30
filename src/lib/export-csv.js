/**
 * Helper terpusat untuk ekspor CSV yang rapi saat dibuka di Microsoft Excel
 * (regional Indonesia maupun internasional) dan Google Sheets.
 */

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  const text = String(value).replace(/\r?\n/g, " ").trim();
  const safe = FORMULA_PREFIX.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsvContent({ headers = [], rows = [], includeExcelSep = true } = {}) {
  const lines = [];
  if (includeExcelSep) {
    lines.push("sep=,");
  }
  if (headers.length > 0) {
    lines.push(headers.map((h) => sanitizeCsvCell(h)).join(","));
  }
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    lines.push(row.map((cell) => sanitizeCsvCell(cell)).join(","));
  }
  // UTF-8 BOM agar Excel Windows membaca karakter Indonesia & simbol tanpa korup.
  return `\uFEFF${lines.join("\r\n")}`;
}

export function formatFilenameDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type) => parts.find((p) => p.type === type)?.value || "00";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function downloadCsv({ filename, headers = [], rows = [], includeExcelSep = true }) {
  if (typeof window === "undefined") return false;
  const content = buildCsvContent({ headers, rows, includeExcelSep });
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}
