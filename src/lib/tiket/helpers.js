import QRCode from "qrcode";

export const TIKET_INCLUDE = {
  itemPesanan: {
    select: {
      id: true,
      jumlah: true,
      hargaSatuan: true,
      subtotal: true,
      kategoriTiket: { select: { id: true, nama: true, harga: true } },
      paketBundling: { select: { id: true, nama: true, jumlah: true, harga: true } },
      pesanan: {
        select: {
          id: true,
          nomorPesanan: true,
          status: true,
          penggunaId: true,
          namaPembeli: true,
          emailPembeli: true,
          teleponPembeli: true,
          dibuatPada: true,
          event: {
            select: {
              id: true,
              nama: true,
              lokasi: true,
              mulaiPada: true,
              selesaiPada: true,
              penyelenggaraId: true,
            },
          },
        },
      },
    },
  },
};

export async function withQrCode(ticket) {
  return {
    ...ticket,
    qrCode: await QRCode.toDataURL(ticket.kodeQr, { width: 256, margin: 1 }),
  };
}

export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}
