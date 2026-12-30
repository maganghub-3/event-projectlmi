/**
 * Generator Laporan PDF resmi berbasis jsPDF + jspdf-autotable.
 * Menggunakan dynamic import agar library PDF hanya dimuat saat tombol Ekspor PDF diklik.
 */

import { formatFilenameDate } from "./export-csv";

const BRAND_NAVY = [35, 43, 120]; // #232B78
const BRAND_LIGHT = [241, 244, 253];
const SLATE_900 = [15, 23, 42];
const SLATE_600 = [71, 85, 105];
const SLATE_400 = [148, 163, 184];
const BORDER_SLATE = [226, 232, 240];

function formatRupiah(value) {
  const num = Number(value || 0);
  return `Rp ${Math.round(num).toLocaleString("id-ID")}`;
}

function formatPrintTimestampWib(date = new Date()) {
  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${formatted.replace(".", ":")} WIB`;
}

async function createPdfContext({ orientation = "portrait" } = {}) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableMod.default || autoTableMod.autoTable;
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
  return { doc, autoTable };
}

function drawHeaderBanner(doc, { badge, title, subtitle, metaRight = [] }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const headerHeight = 32;

  doc.setFillColor(...BRAND_NAVY);
  doc.rect(0, 0, pageWidth, headerHeight, "F");

  // Kiri: Badge & Judul Laporan
  doc.setTextColor(199, 210, 254);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(String(badge || "LMI EVENT · LAPORAN PENYELENGGARA").toUpperCase(), marginX, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(String(title || "Laporan Penjualan"), marginX, 19);

  if (subtitle) {
    doc.setTextColor(226, 232, 240);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(String(subtitle), marginX, 26);
  }

  // Kanan: Metadata cetak
  if (metaRight.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(226, 232, 240);
    metaRight.forEach((line, idx) => {
      doc.text(String(line), pageWidth - marginX, 12 + idx * 5, {
        align: "right",
      });
    });
  }

  return headerHeight + 8;
}

function drawKpiCards(doc, items = [], startY = 40) {
  if (!items.length) return startY;
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const gap = 4;
  const cardWidth = (pageWidth - marginX * 2 - gap * (items.length - 1)) / items.length;
  const cardHeight = 20;

  items.forEach((item, idx) => {
    const x = marginX + idx * (cardWidth + gap);
    doc.setFillColor(...BRAND_LIGHT);
    doc.setDrawColor(...BORDER_SLATE);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 3, 3, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_600);
    doc.text(String(item.label || "").toUpperCase(), x + 3.5, startY + 6.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...SLATE_900);
    doc.text(String(item.value ?? "-"), x + 3.5, startY + 14.5, {
      maxWidth: cardWidth - 7,
    });
  });

  return startY + cardHeight + 8;
}

function drawSectionHeading(doc, title, y) {
  const marginX = 14;
  const pageHeight = doc.internal.pageSize.getHeight();
  let nextY = y;
  if (nextY > pageHeight - 36) {
    doc.addPage();
    nextY = 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...BRAND_NAVY);
  doc.text(String(title), marginX, nextY);
  return nextY + 3.5;
}

function addFootersToAllPages(doc, footerLeft = "LMI Event · Dokumen Laporan Penyelenggara") {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_SLATE);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_400);
    doc.text(footerLeft, marginX, pageHeight - 8);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: "right",
    });
  }
}

/**
 * Ekspor PDF Laporan Penjualan Lintas Acara (Dashboard EO -> Laporan).
 */
export async function exportEoSummaryPdf({
  organizationName = "Penyelenggara LMI Event",
  stats = {},
  events = [],
  orders = [],
  paymentDistribution = [],
} = {}) {
  const { doc, autoTable } = await createPdfContext({ orientation: "portrait" });
  const generatedAt = formatPrintTimestampWib();

  let cursorY = drawHeaderBanner(doc, {
    badge: "LMI Event · Laporan Penyelenggara",
    title: "Laporan Penjualan Lintas Acara",
    subtitle: organizationName,
    metaRight: [`Dicetak: ${generatedAt}`, `Total Acara: ${events.length}`],
  });

  cursorY = drawKpiCards(
    doc,
    [
      { label: "Total Pendapatan", value: formatRupiah(stats.totalRevenue || 0) },
      { label: "Tiket Terjual", value: `${Number(stats.totalSold || 0).toLocaleString("id-ID")} tiket` },
      { label: "Total Pesanan", value: `${Number(stats.totalOrders || 0).toLocaleString("id-ID")} pesanan` },
      { label: "Jumlah Acara", value: `${Number(stats.totalEvents || events.length)} acara` },
    ],
    cursorY
  );

  // Tabel 1: Ringkasan Performa per Acara
  cursorY = drawSectionHeading(doc, "1. Ringkasan Performa per Acara", cursorY);
  const eventRows = events.map((ev, idx) => [
    String(idx + 1),
    ev.title || "Acara",
    ev.date || "-",
    String(ev.statusLabel || ev.status || "-"),
    `${Number(ev.sold || 0).toLocaleString("id-ID")}`,
    formatRupiah(ev.revenue || 0),
  ]);
  const totalEventSold = events.reduce((s, e) => s + Number(e.sold || 0), 0);
  const totalEventRev = events.reduce((s, e) => s + Number(e.revenue || 0), 0);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [["No", "Nama Acara", "Tanggal", "Status", "Terjual", "Pendapatan"]],
    body:
      eventRows.length > 0
        ? eventRows
        : [["-", "Belum ada acara terdaftar", "-", "-", "0", "Rp 0"]],
    foot:
      eventRows.length > 0
        ? [["", "Total Seluruh Acara", "", "", String(totalEventSold), formatRupiah(totalEventRev)]]
        : undefined,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.5, textColor: SLATE_900, lineColor: BORDER_SLATE },
    headStyles: { fillColor: BRAND_NAVY, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: BRAND_LIGHT, textColor: SLATE_900, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      4: { cellWidth: 18, halign: "right" },
      5: { cellWidth: 32, halign: "right" },
    },
  });

  cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 9;

  // Tabel 2: Distribusi Metode Pembayaran (jika ada)
  if (paymentDistribution.length > 0) {
    cursorY = drawSectionHeading(doc, "2. Ringkasan Metode Pembayaran (Lunas)", cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: 14, right: 14, bottom: 18 },
      head: [["Metode Pembayaran", "Jumlah Pesanan", "Persentase"]],
      body: paymentDistribution.map((item) => [
        item.label || "Lainnya",
        `${Number(item.count || 0)} pesanan`,
        `${Number(item.value || 0)}%`,
      ]),
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2.5, textColor: SLATE_900, lineColor: BORDER_SLATE },
      headStyles: { fillColor: BRAND_NAVY, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        1: { cellWidth: 36, halign: "right" },
        2: { cellWidth: 28, halign: "right" },
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 9;
  }

  // Tabel 3: Rincian Transaksi Pesanan
  const orderHeading =
    paymentDistribution.length > 0
      ? "3. Rincian Transaksi Pesanan"
      : "2. Rincian Transaksi Pesanan";
  cursorY = drawSectionHeading(doc, orderHeading, cursorY);

  const orderBody = orders.map((row, idx) => [
    String(idx + 1),
    row.id || "-",
    row.orderDate || "-",
    row.name || "-",
    row.eventTitle || "-",
    String(row.qty || 1),
    row.payment || "-",
    row.statusLabel || row.orderStatus || "-",
    formatRupiah(row.total || 0),
  ]);
  const totalOrdersAmount = orders
    .filter((r) => String(r.orderStatus || "").toUpperCase() === "DIBAYAR")
    .reduce((sum, r) => sum + Number(r.total || 0), 0);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [["No", "Kode Pesanan", "Tanggal", "Pembeli", "Acara", "Qty", "Metode", "Status", "Total"]],
    body:
      orderBody.length > 0
        ? orderBody
        : [["-", "Belum ada transaksi pesanan", "-", "-", "-", "-", "-", "-", "-"]],
    foot:
      orderBody.length > 0
        ? [["", "Total Transaksi Lunas", "", "", "", "", "", "", formatRupiah(totalOrdersAmount)]]
        : undefined,
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: SLATE_900, lineColor: BORDER_SLATE },
    headStyles: { fillColor: BRAND_NAVY, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: BRAND_LIGHT, textColor: SLATE_900, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      5: { cellWidth: 10, halign: "center" },
      8: { cellWidth: 26, halign: "right" },
    },
  });

  addFootersToAllPages(doc, `LMI Event · ${organizationName}`);
  doc.save(`laporan-penjualan-eo-${formatFilenameDate()}.pdf`);
}

/**
 * Ekspor PDF Laporan Detail 1 Acara (Dashboard EO -> Event -> Laporan).
 */
export async function exportEoEventReportPdf({
  organizationName = "Penyelenggara LMI Event",
  event = {},
  attendees = [],
  dailySales = [],
  paymentMethods = {},
} = {}) {
  const { doc, autoTable } = await createPdfContext({ orientation: "portrait" });
  const generatedAt = formatPrintTimestampWib();
  const checkedInCount = attendees.filter((a) => a.checkedIn).length;
  const checkInRate = attendees.length
    ? Math.round((checkedInCount / attendees.length) * 100)
    : 0;

  let cursorY = drawHeaderBanner(doc, {
    badge: `LMI Event · ${organizationName}`,
    title: event.title || "Laporan Acara",
    subtitle: [event.date, event.venue, event.city].filter(Boolean).join(" • "),
    metaRight: [`Dicetak: ${generatedAt}`, `Status: ${event.statusLabel || event.status || "-"}`],
  });

  cursorY = drawKpiCards(
    doc,
    [
      { label: "Total Pendapatan", value: formatRupiah(event.revenue || 0) },
      { label: "Tiket Terjual", value: `${Number(event.sold || 0)} / ${Number(event.quota || 0)}` },
      { label: "Total Pemegang", value: `${attendees.length} peserta` },
      { label: "Tingkat Check-in", value: `${checkInRate}% (${checkedInCount})` },
    ],
    cursorY
  );

  // Tabel 1: Penjualan Harian
  cursorY = drawSectionHeading(doc, "1. Rekap Penjualan Harian", cursorY);
  const dailyRows = dailySales.map((day) => [
    day.date || "-",
    `${Number(day.sold || 0)} tiket`,
    formatRupiah(day.revenue || 0),
  ]);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [["Tanggal", "Tiket Terjual", "Pendapatan"]],
    body: dailyRows.length > 0 ? dailyRows : [["Belum ada transaksi lunas", "0 tiket", "Rp 0"]],
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.5, textColor: SLATE_900, lineColor: BORDER_SLATE },
    headStyles: { fillColor: BRAND_NAVY, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      1: { cellWidth: 34, halign: "right" },
      2: { cellWidth: 42, halign: "right" },
    },
  });

  cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 9;

  // Tabel 2: Pendapatan per Metode Pembayaran
  const methodEntries = Object.entries(paymentMethods || {});
  if (methodEntries.length > 0) {
    cursorY = drawSectionHeading(doc, "2. Pendapatan per Metode Pembayaran", cursorY);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: 14, right: 14, bottom: 18 },
      head: [["Metode Pembayaran", "Total Pendapatan"]],
      body: methodEntries.map(([method, total]) => [method, formatRupiah(total)]),
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2.5, textColor: SLATE_900, lineColor: BORDER_SLATE },
      headStyles: { fillColor: BRAND_NAVY, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: { 1: { cellWidth: 46, halign: "right" } },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + 9;
  }

  // Tabel 3: Daftar Peserta & Check-in
  const attendeeTitle =
    methodEntries.length > 0
      ? "3. Daftar Peserta & Status Check-in"
      : "2. Daftar Peserta & Status Check-in";
  cursorY = drawSectionHeading(doc, attendeeTitle, cursorY);

  const attendeeBody = attendees.map((row, idx) => [
    String(idx + 1),
    row.id || "-",
    row.name || "-",
    row.email || "-",
    row.ticketType || "Tiket",
    row.checkedIn ? "Sudah Masuk" : "Belum Masuk",
  ]);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: 14, right: 14, bottom: 18 },
    head: [["No", "Kode Tiket", "Nama Pemegang", "Email", "Kategori", "Check-in"]],
    body:
      attendeeBody.length > 0
        ? attendeeBody
        : [["-", "Belum ada peserta terdaftar", "-", "-", "-", "-"]],
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: SLATE_900, lineColor: BORDER_SLATE },
    headStyles: { fillColor: BRAND_NAVY, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      5: { cellWidth: 24, halign: "center" },
    },
  });

  addFootersToAllPages(doc, `LMI Event · Laporan ${event.title || "Acara"}`);
  const safeSlug = String(event.slug || event.id || "acara")
    .replace(/[^a-z0-9-_]/gi, "-")
    .slice(0, 40);
  doc.save(`laporan-${safeSlug}-${formatFilenameDate()}.pdf`);
}
