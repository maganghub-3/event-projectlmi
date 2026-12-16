export const GATED_FIELDS = ["nama", "namaBank", "nomorRekening", "namaPemilikRekening"];
export const DIRECT_FIELDS = [
  "logo",
  "deskripsi",
  "emailKontak",
  "teleponKontak",
  "website",
  "kategoriAcaraUtama",
  "kota",
];

export function pickFields(source, fields) {
  const out = {};
  for (const f of fields) {
    if (Object.prototype.hasOwnProperty.call(source, f)) out[f] = source[f];
  }
  return out;
}

export function hasAnyField(obj, fields) {
  return fields.some((f) => Object.prototype.hasOwnProperty.call(obj, f));
}

export function snapshotPenyelenggara(row, fields) {
  const snap = {};
  for (const f of fields) snap[f] = row[f] ?? null;
  return snap;
}
