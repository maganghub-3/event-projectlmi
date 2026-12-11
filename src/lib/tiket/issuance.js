import { randomUUID } from "node:crypto";

// Membuat kode QR unik untuk satu tiket.
function buildKodeQr(nomorPesanan, itemPesananId, urutan) {
  const base = String(nomorPesanan || "TIKET").replace(/[^a-zA-Z0-9-]/g, "");
  return `${base}-${itemPesananId}-${urutan}-${randomUUID().slice(0, 8)}`;
}

// Menerbitkan tiket yang belum ada untuk sekumpulan item pesanan.
// Idempoten: jumlah tiket dihitung dari jumlah item x isi paket bundling
// dikurangi tiket yang sudah ada.
export async function issueTicketsForItems(client, items) {
  for (const item of items) {
    const totalTiket =
      Math.max(1, item.jumlah) *
      Math.max(1, item.paketBundling?.jumlah ?? 1);
    const sudahAda = item.tiket?.length ?? 0;
    const sisa = Math.max(0, totalTiket - sudahAda);

    if (sisa === 0) continue;

    await client.tiket.createMany({
      data: Array.from({ length: sisa }, (_, index) => ({
        itemPesananId: item.id,
        kodeQr: buildKodeQr(
          item.pesanan?.nomorPesanan,
          item.id,
          sudahAda + index + 1,
        ),
        namaPemegang: null,
        noIdentitasPemegang: null,
      })),
    });
  }
}

// Menerbitkan seluruh tiket untuk satu pesanan. Dipakai otomatis saat
// pembayaran menjadi DIBAYAR, sehingga pembeli tidak perlu memanggil API.
export async function issueTicketsForPesanan(client, pesananId) {
  const items = await client.itemPesanan.findMany({
    where: { pesananId },
    select: {
      id: true,
      jumlah: true,
      paketBundling: { select: { jumlah: true } },
      tiket: { select: { id: true } },
      pesanan: { select: { nomorPesanan: true } },
    },
  });

  await issueTicketsForItems(client, items);
}
