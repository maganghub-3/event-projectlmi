// Penyimpanan privat dokumen verifikasi.
//
// TODO(backend): ganti modul ini dengan endpoint server yang:
//   - hanya bisa diakses oleh EO pemilik dan admin,
//   - menyimpan berkas di objek storage privat,
//   - mengembalikan URL bertanda tangan (signed URL) yang kedaluwarsa.
// Sampai backend tersedia, berkas hanya disimpan di memori klien dan metadata
// dokumen yang dikembalikan ke UI tidak pernah memuat alamat/URL publik.

const privateFiles = new Map();

function fileKey(ownerId, documentId) {
  return `${ownerId}::${documentId}`;
}

export function canAccessDocument(ownerId, documentId, requesterId, isAdmin = false) {
  const key = fileKey(ownerId, documentId);
  return privateFiles.has(key) && (isAdmin || requesterId === ownerId);
}

export function savePrivateDocument({ ownerId, documentId, file, dataUrl, actor, uploadedAt }) {
  if (!ownerId || !documentId) return false;
  privateFiles.set(fileKey(ownerId, documentId), {
    ownerId,
    documentId,
    name: String(file?.name || "dokumen"),
    type: String(file?.type || ""),
    size: Number(file?.size || 0),
    dataUrl: String(dataUrl || ""),
    actor: actor || "",
    uploadedAt: uploadedAt || "",
  });
  return true;
}

export function removePrivateDocument(ownerId, documentId) {
  return privateFiles.delete(fileKey(ownerId, documentId));
}

// Mengembalikan berkas hanya untuk pemilik EO atau admin. Tidak pernah
// mengembalikan alamat publik: pemanggilan UI membuat object URL sementara.
export function getPrivateDocument({ ownerId, documentId, requesterId, isAdmin = false }) {
  if (!canAccessDocument(ownerId, documentId, requesterId, isAdmin)) return null;
  const stored = privateFiles.get(fileKey(ownerId, documentId));
  return stored ? { ...stored } : null;
}
