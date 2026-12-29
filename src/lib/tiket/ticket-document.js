import fs from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const BRAND = rgb(59 / 255, 65 / 255, 151 / 255); // #3B4197
const BRAND_DARK = rgb(47 / 255, 53 / 255, 125 / 255); // #2F357D
const GOLD = rgb(255 / 255, 170 / 255, 35 / 255); // #FFAA23
const SOFT = rgb(244 / 255, 245 / 255, 251 / 255); // #F4F5FB
const TEXT = rgb(31 / 255, 41 / 255, 58 / 255);
const MUTED = rgb(100 / 255, 116 / 255, 139 / 255);
const WHITE = rgb(1, 1, 1);
const PAGE_BG = rgb(251 / 255, 252 / 255, 255 / 255);
const BORDER = rgb(219 / 255, 224 / 255, 240 / 255);
const BORDER_SOFT = rgb(224 / 255, 228 / 255, 238 / 255);
const STATUS_BG = rgb(237 / 255, 252 / 255, 242 / 255);
const STATUS_BORDER = rgb(153 / 255, 217 / 255, 171 / 255);
const STATUS_TEXT = rgb(33 / 255, 133 / 255, 71 / 255);

function fmtDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
}

function fmtMoney(value) {
  const n = Number(value ?? 0);
  return `Rp ${n.toLocaleString("id-ID")}`;
}

function safeText(value, fallback = "-") {
  const s = String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .trim();
  if (!s) return fallback;
  // Standard PDF fonts (WinAnsi) don't support all unicode; keep printable latin-1/common chars.
  return s.normalize("NFKD").replace(/[^\x20-\x7E\xA0-\xFF]/g, (ch) => {
    // keep a few common punctuation fallbacks
    if (ch === "–" || ch === "—") return "-";
    return "?";
  });
}

function wrapText(text, font, size, maxWidth) {
  const raw = safeText(text);
  const words = raw.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    // break very long token
    let token = word;
    while (font.widthOfTextAtSize(token, size) > maxWidth && token.length > 1) {
      let cut = token.length - 1;
      while (
        cut > 1 &&
        font.widthOfTextAtSize(token.slice(0, cut), size) > maxWidth
      )
        cut--;
      lines.push(token.slice(0, cut));
      token = token.slice(cut);
    }
    line = token;
  }
  if (line) lines.push(line);
  return lines.length ? lines : ["-"];
}

function drawText(page, text, { x, y, font, size, color = TEXT }) {
  page.drawText(safeText(text), { x, y, font, size, color });
}

async function loadLogo(pdfDoc) {
  const candidates = [
    path.join(process.cwd(), "public", "images", "lmi-logo.png"),
    path.join(process.cwd(), "public", "images", "LMIbiru.png"),
  ];
  for (const p of candidates) {
    try {
      const bytes = await fs.readFile(p);
      const image = await pdfDoc.embedPng(bytes);
      return { image, path: p };
    } catch {
      // try next
    }
  }
  return null;
}

export async function buildTicketsPdf({ pesanan }) {
  const event = pesanan?.event || {};
  const items = pesanan?.item || [];
  const tickets = [];
  for (const item of items) {
    const namaKategori = item.kategoriTiket?.nama || "Tiket";
    const namaPaket = item.paketBundling?.nama
      ? ` (${item.paketBundling.nama})`
      : "";
    for (const t of item.tiket || []) {
      tickets.push({
        kodeQr: t.kodeQr,
        namaTiket: `${namaKategori}${namaPaket}`,
        status: t.status || "VALID",
      });
    }
  }

  const list = tickets.length
    ? tickets
    : [{ kodeQr: "-", namaTiket: "Tiket", status: "-" }];
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const logo = await loadLogo(pdfDoc);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 36;

  for (let idx = 0; idx < list.length; idx++) {
    const t = list[idx];
    const no = idx + 1;
    const total = list.length;
    const page = pdfDoc.addPage([pageW, pageH]);

    // Background
    page.drawRectangle({
      x: 0,
      y: 0,
      width: pageW,
      height: pageH,
      color: PAGE_BG,
    });
    page.drawRectangle({
      x: 0,
      y: pageH - 120,
      width: pageW,
      height: 120,
      color: BRAND,
    });
    page.drawRectangle({
      x: 0,
      y: pageH - 126,
      width: pageW,
      height: 6,
      color: GOLD,
    });
    page.drawRectangle({
      x: pageW - 165,
      y: pageH - 120,
      width: 165,
      height: 120,
      color: BRAND_DARK,
    });

    // Header
    const brandX = margin;
    drawText(page, "LMI EVENT", {
      x: brandX,
      y: pageH - 30,
      font: fontBold,
      size: 11,
      color: rgb(219 / 255, 224 / 255, 250 / 255),
    });
    drawText(page, "E-TIKET", {
      x: brandX - 1,
      y: pageH - 65,
      font: fontBold,
      size: 28,
      color: WHITE,
    });
    drawText(page, `Tiket ${no} dari ${total}`, {
      x: brandX,
      y: pageH - 85,
      font: fontBold,
      size: 10,
      color: rgb(236 / 255, 238 / 255, 252 / 255),
    });
    drawText(page, safeText(pesanan?.nomorPesanan || "-"), {
      x: brandX,
      y: pageH - 100,
      font,
      size: 9,
      color: rgb(210 / 255, 216 / 255, 245 / 255),
    });

    if (logo?.image) {
      const maxW = 119;
      const maxH = 72;
      const scale = Math.min(maxW / logo.image.width, maxH / logo.image.height);
      const w = logo.image.width * scale;
      const h = logo.image.height * scale;
      const logoX = pageW - margin - w + 15;
      const logoY = pageH - 93 - (maxH - h) / 2 - h + maxH;
      page.drawImage(logo.image, { x: logoX, y: logoY, width: w, height: h });
    }

    // Event card
    const cardX = margin;
    const cardY = 520;
    const cardW = pageW - margin * 2;
    const cardH = 170;
    page.drawRectangle({
      x: cardX,
      y: cardY,
      width: cardW,
      height: cardH,
      color: WHITE,
      borderColor: BORDER,
      borderWidth: 1,
    });
    page.drawRectangle({
      x: cardX,
      y: cardY + cardH - 34,
      width: cardW,
      height: 34,
      color: SOFT,
    });
    drawText(page, "DETAIL EVENT", {
      x: cardX + 18,
      y: cardY + cardH - 20,
      font: fontBold,
      size: 10,
      color: BRAND,
    });

    const eventNameLines = wrapText(event.nama || "Event", fontBold, 12, 280);
    let ey = cardY + cardH - 56;
    drawText(page, "Nama Event", {
      x: cardX + 18,
      y: ey,
      font,
      size: 8.5,
      color: MUTED,
    });
    eventNameLines.slice(0, 2).forEach((ln, i) => {
      drawText(page, ln, {
        x: cardX + 18,
        y: ey - 16 - i * 14,
        font: fontBold,
        size: 12,
        color: TEXT,
      });
    });
    const afterNameY = ey - 16 - (Math.min(2, eventNameLines.length) - 1) * 14;
    drawText(page, "Tanggal", {
      x: cardX + 18,
      y: afterNameY - 24,
      font,
      size: 8.5,
      color: MUTED,
    });
    drawText(page, fmtDate(event.mulaiPada), {
      x: cardX + 18,
      y: afterNameY - 38,
      font,
      size: 10,
      color: TEXT,
    });
    drawText(page, "Lokasi", {
      x: cardX + 18,
      y: afterNameY - 60,
      font,
      size: 8.5,
      color: MUTED,
    });
    const lokasiLines = wrapText(
      event.lokasi || event.alamat || "-",
      font,
      10,
      280,
    );
    lokasiLines.slice(0, 2).forEach((ln, i) => {
      drawText(page, ln, {
        x: cardX + 18,
        y: afterNameY - 74 - i * 13,
        font,
        size: 10,
        color: TEXT,
      });
    });

    // Order info right column
    const rightX = cardX + 330;
    page.drawLine({
      start: { x: rightX - 18, y: cardY + 18 },
      end: { x: rightX - 18, y: cardY + cardH - 44 },
      thickness: 1,
      color: BORDER_SOFT,
    });
    drawText(page, "Pemesan", {
      x: rightX,
      y: cardY + cardH - 58,
      font,
      size: 8.5,
      color: MUTED,
    });
    drawText(page, safeText(pesanan?.namaPembeli || "-").slice(0, 28), {
      x: rightX,
      y: cardY + cardH - 74,
      font: fontBold,
      size: 10,
      color: TEXT,
    });
    drawText(page, "Email", {
      x: rightX,
      y: cardY + cardH - 96,
      font,
      size: 8.5,
      color: MUTED,
    });
    drawText(page, safeText(pesanan?.emailPembeli || "-").slice(0, 32), {
      x: rightX,
      y: cardY + cardH - 110,
      font,
      size: 9,
      color: TEXT,
    });
    drawText(page, "Total Dibayar", {
      x: rightX,
      y: cardY + cardH - 132,
      font,
      size: 8.5,
      color: MUTED,
    });
    drawText(page, fmtMoney(pesanan?.total), {
      x: rightX,
      y: cardY + cardH - 148,
      font: fontBold,
      size: 11,
      color: BRAND,
    });

    // Ticket card
    const tX = margin;
    const tY = 170;
    const tW = pageW - margin * 2;
    const tH = 300;
    page.drawRectangle({
      x: tX,
      y: tY,
      width: tW,
      height: tH,
      color: WHITE,
      borderColor: rgb(209 / 255, 214 / 255, 235 / 255),
      borderWidth: 1,
    });
    page.drawRectangle({
      x: tX,
      y: tY + tH - 42,
      width: tW,
      height: 42,
      color: BRAND,
    });
    page.drawRectangle({
      x: tX,
      y: tY + tH - 46,
      width: tW,
      height: 4,
      color: GOLD,
    });
    drawText(page, "DETAIL TIKET", {
      x: tX + 18,
      y: tY + tH - 24,
      font: fontBold,
      size: 11,
      color: WHITE,
    });
    drawText(page, `#${String(no).padStart(2, "0")}`, {
      x: tX + tW - 52,
      y: tY + tH - 24,
      font: fontBold,
      size: 12,
      color: GOLD,
    });

    // separator
    const sepX = tX + 320;
    for (let sy = tY + 20; sy < tY + tH - 56; sy += 10) {
      page.drawLine({
        start: { x: sepX, y: sy },
        end: { x: sepX, y: Math.min(sy + 5, tY + tH - 56) },
        thickness: 1,
        color: rgb(204 / 255, 212 / 255, 230 / 255),
      });
    }

    drawText(page, "Jenis Tiket", {
      x: tX + 24,
      y: tY + tH - 78,
      font,
      size: 8.5,
      color: MUTED,
    });
    const ticketNameLines = wrapText(t.namaTiket || "Tiket", fontBold, 16, 270);
    ticketNameLines.slice(0, 3).forEach((ln, i) => {
      drawText(page, ln, {
        x: tX + 24,
        y: tY + tH - 102 - i * 20,
        font: fontBold,
        size: 16,
        color: TEXT,
      });
    });

    drawText(page, "Kode Tiket", {
      x: tX + 24,
      y: tY + 150,
      font,
      size: 8.5,
      color: MUTED,
    });
    const kode = safeText(t.kodeQr || "-");
    drawText(page, kode.slice(0, 42), {
      x: tX + 24,
      y: tY + 134,
      font: fontBold,
      size: 10,
      color: BRAND_DARK,
    });
    if (kode.length > 42) {
      drawText(page, kode.slice(42, 84), {
        x: tX + 24,
        y: tY + 120,
        font,
        size: 9,
        color: BRAND_DARK,
      });
    }

    drawText(page, "Status", {
      x: tX + 24,
      y: tY + 92,
      font,
      size: 8.5,
      color: MUTED,
    });
    const statusText = safeText(t.status || "VALID");
    page.drawRectangle({
      x: tX + 24,
      y: tY + 66,
      width: 90,
      height: 22,
      color: STATUS_BG,
      borderColor: STATUS_BORDER,
      borderWidth: 0.8,
    });
    drawText(page, statusText, {
      x: tX + 36,
      y: tY + 73,
      font: fontBold,
      size: 9,
      color: STATUS_TEXT,
    });

    drawText(page, "Tunjukkan QR ini saat check-in.", {
      x: tX + 24,
      y: tY + 40,
      font,
      size: 9,
      color: MUTED,
    });
    drawText(page, "Satu QR berlaku untuk satu tiket.", {
      x: tX + 24,
      y: tY + 26,
      font,
      size: 9,
      color: MUTED,
    });

    // QR area
    const qrPng = await QRCode.toBuffer(String(t.kodeQr || "-"), {
      type: "png",
      errorCorrectionLevel: "M",
      margin: 1,
      width: 300,
      color: { dark: "#1F2940", light: "#FFFFFF" },
    });
    const qrImage = await pdfDoc.embedPng(qrPng);
    const qrSizePx = 150;
    const qrX = tX + 350;
    const qrY = tY + 60;
    page.drawRectangle({
      x: qrX - 14,
      y: qrY - 14,
      width: qrSizePx + 28,
      height: qrSizePx + 44,
      color: SOFT,
      borderColor: BORDER,
      borderWidth: 1,
    });
    drawText(page, "SCAN QR", {
      x: qrX + 46,
      y: qrY + qrSizePx + 10,
      font: fontBold,
      size: 9,
      color: BRAND,
    });
    page.drawRectangle({
      x: qrX - 4,
      y: qrY - 4,
      width: qrSizePx + 8,
      height: qrSizePx + 8,
      color: WHITE,
      borderColor: BORDER_SOFT,
      borderWidth: 0.8,
    });
    page.drawImage(qrImage, {
      x: qrX,
      y: qrY,
      width: qrSizePx,
      height: qrSizePx,
    });

    // Footer
    page.drawLine({
      start: { x: margin, y: 78 },
      end: { x: pageW - margin, y: 78 },
      thickness: 1,
      color: BORDER,
    });
    drawText(
      page,
      "Dokumen ini adalah bukti tiket digital yang sah. Jangan bagikan kode QR kepada pihak tidak dikenal.",
      {
        x: margin,
        y: 60,
        font,
        size: 8.5,
        color: MUTED,
      },
    );
    drawText(page, `Halaman ${no} / ${total}`, {
      x: pageW - margin - 70,
      y: 60,
      font,
      size: 8.5,
      color: MUTED,
    });
    drawText(page, "LMI Event", {
      x: margin,
      y: 44,
      font: fontBold,
      size: 8.5,
      color: BRAND,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
