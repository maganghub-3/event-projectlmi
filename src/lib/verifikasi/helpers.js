import crypto from "crypto";
import { NextResponse } from "next/server";

export const STATUS_VERIFIKASI = [
  "MENUNGGU",
  "DISETUJUI",
  "DISETUJUI_DENGAN_CATATAN",
  "DITOLAK",
];

export const VERIFIKASI_INCLUDE = {
  penyelenggara: {
    select: { id: true, nama: true, status: true },
  },
  pengguna: {
    select: {
      id: true,
      nama: true,
      email: true,
      peran: true,
      status: true,
    },
  },
  verifikator: {
    select: { id: true, nama: true, email: true },
  },
};

export function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function serializeVerifikasi(record) {
  const data = { ...record };
  delete data.ktpPath;
  delete data.npwpPath;
  delete data.dokumenLegalPath;
  return {
    ...data,
    dokumen: {
      ktp: `/api/verifikasi-penyelenggara/${record.id}/dokumen?jenis=ktp`,
      npwp: `/api/verifikasi-penyelenggara/${record.id}/dokumen?jenis=npwp`,
      legal: `/api/verifikasi-penyelenggara/${record.id}/dokumen?jenis=legal`,
    },
  };
}

export function generatePassword(length = 12) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(length);
  let password = "";
  for (let index = 0; index < length; index += 1) {
    password += alphabet[bytes[index] % alphabet.length];
  }
  return password;
}

export function normalizeDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}
