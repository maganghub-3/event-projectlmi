import test from "node:test";
import assert from "node:assert/strict";
import {
  mapCategoryIdsToBackendLabel,
  mapEoTypeToBackendJenis,
  mapRemoteCategoryToIds,
  mapRemotePenyelenggaraToProfile,
  normalizeRemoteEoType,
  parseRemoteBankAccount,
} from "../src/features/organizers/profile-mapper.js";

test("normalizeRemoteEoType maps backend enum values to profile eoType", () => {
  assert.equal(normalizeRemoteEoType("PT"), "perusahaan");
  assert.equal(normalizeRemoteEoType("PERUSAHAAN"), "perusahaan");
  assert.equal(normalizeRemoteEoType("PERORANGAN"), "perorangan");
  assert.equal(normalizeRemoteEoType("KOMUNITAS"), "komunitas");
  assert.equal(normalizeRemoteEoType(""), "");
});

test("mapRemoteCategoryToIds matches category labels and ids", () => {
  assert.deepEqual(mapRemoteCategoryToIds("Kajian & Amal"), ["kajian"]);
  assert.deepEqual(mapRemoteCategoryToIds("musik, workshop"), ["musik", "workshop"]);
  assert.deepEqual(mapRemoteCategoryToIds(""), []);
});

test("parseRemoteBankAccount parses bank string and fallback holder", () => {
  const parsed = parseRemoteBankAccount(
    { rekeningBank: "BCA 1234567890", namaPenyelenggara: "Yayasan Cahaya" },
    "Fallback"
  );
  assert.deepEqual(parsed, {
    name: "BCA",
    number: "1234567890",
    holder: "Yayasan Cahaya",
  });
});

test("mapRemotePenyelenggaraToProfile populates basic approved EO data even without verifikasi relation", () => {
  const remote = {
    id: 12,
    nama: "LMI Dakwah Center",
    logo: null,
    deskripsi: "Penyelenggara kajian rutin.",
    emailKontak: "dakwah@lmizakat.id",
    teleponKontak: "081234567890",
    status: "AKTIF",
    pengguna: {
      id: 99,
      nama: "Ahmad PIC",
      email: "dakwah@lmizakat.id",
      noHp: "081234567890",
      kota: "Surabaya",
      peran: "ADMIN_EVENT",
    },
  };

  const merged = mapRemotePenyelenggaraToProfile(remote, {
    name: "Penyelenggara Event",
    slug: "",
    logo: "/images/lmi-logo.png",
    kota: "",
    documents: [],
    bank: { name: "", number: "", holder: "" },
    socials: { instagram: "", tiktok: "", website: "" },
  });

  assert.equal(merged.name, "LMI Dakwah Center");
  assert.equal(merged.slug, "lmi-dakwah-center");
  assert.equal(merged.logo, "");
  assert.equal(merged.description, "Penyelenggara kajian rutin.");
  assert.equal(merged.publicEmail, "dakwah@lmizakat.id");
  assert.equal(merged.whatsapp, "+6281234567890");
  assert.equal(merged.kota, "Surabaya");
  assert.equal(merged.picName, "Ahmad PIC");
  assert.equal(merged.verificationStatus, "TERVERIFIKASI");
  assert.equal(merged.bankVerification, "Terverifikasi");
  assert.equal(merged.payoutLocked, false);
  assert.equal(merged.documents.length, 3);
  assert.ok(
    merged.documents.every(
      (doc) => doc.status === "Terverifikasi" && doc.hasFile && doc.fromRegistration
    )
  );
});

test("mapRemotePenyelenggaraToProfile populates documents, bank, eoType, and website when verifikasi is returned", () => {
  const remote = {
    id: 15,
    nama: "PT Sinar Acara Nusantara",
    status: "AKTIF",
    emailKontak: "halo@sinaracara.id",
    verifikasi: {
      id: 41,
      namaPenyelenggara: "PT Sinar Acara Nusantara",
      jenisPenyelenggara: "PT",
      kategoriAcaraUtama: "Musik & Konser",
      kota: "Bandung",
      website: "https://sinaracara.id",
      deskripsi: "EO konser nasional.",
      namaPic: "Budi Santoso",
      emailPic: "halo@sinaracara.id",
      noWaPic: "085611112222",
      rekeningBank: "Mandiri 123456789012",
      ktpPath: "ktp-41.jpg",
      npwpPath: "npwp-41.png",
      dokumenLegalPath: "legal-41.pdf",
      status: "DISETUJUI",
      dibuatPada: "2026-12-10T08:00:00.000Z",
    },
  };

  const merged = mapRemotePenyelenggaraToProfile(remote, {
    name: "Penyelenggara Event",
    slug: "",
    documents: [],
    bank: { name: "", number: "", holder: "" },
    socials: { instagram: "", tiktok: "", website: "" },
  });

  assert.equal(merged.eoType, "perusahaan");
  assert.deepEqual(merged.kategori, ["musik"]);
  assert.equal(merged.kota, "Bandung");
  assert.equal(merged.socials.website, "https://sinaracara.id");
  assert.equal(merged.picName, "Budi Santoso");
  assert.equal(merged.bank.name, "Mandiri");
  assert.equal(merged.bank.number, "123456789012");
  assert.equal(merged.bankVerification, "Terverifikasi");
  assert.equal(merged.payoutLocked, false);
  assert.equal(merged.documents.length, 3);
  assert.ok(merged.documents.every((doc) => doc.status === "Terverifikasi" && doc.hasFile));
  assert.equal(merged.documents[0].verifikasiId, 41);
});

test("mapRemotePenyelenggaraToProfile reads all 7 new root Penyelenggara fields from PR #11", () => {
  const remote = {
    id: 22,
    nama: "Komunitas Cahaya Muda",
    logo: null,
    deskripsi: "Komunitas event sosial dan kajian.",
    emailKontak: "halo@cahayamuda.id",
    teleponKontak: "081355556666",
    website: "https://cahayamuda.id",
    jenisPenyelenggara: "KOMUNITAS",
    kategoriAcaraUtama: "Kajian & Amal",
    kota: "Yogyakarta",
    namaBank: "BSI",
    nomorRekening: "7082604191",
    namaPemilikRekening: "Komunitas Cahaya Muda",
    status: "AKTIF",
    dibuatPada: "2026-12-15T06:00:00.000Z",
  };

  const merged = mapRemotePenyelenggaraToProfile(remote, {
    name: "Penyelenggara Event",
    slug: "",
    documents: [],
    bank: { name: "", number: "", holder: "" },
    socials: { instagram: "", tiktok: "", website: "" },
  });

  assert.equal(merged.kota, "Yogyakarta");
  assert.equal(merged.socials.website, "https://cahayamuda.id");
  assert.equal(merged.eoType, "komunitas");
  assert.deepEqual(merged.kategori, ["kajian"]);
  assert.equal(merged.bank.name, "BSI");
  assert.equal(merged.bank.number, "7082604191");
  assert.equal(merged.bank.holder, "Komunitas Cahaya Muda");
  assert.equal(merged.bankVerification, "Terverifikasi");
  assert.equal(merged.payoutLocked, false);
});

test("mapEoTypeToBackendJenis and mapCategoryIdsToBackendLabel format payloads for PUT /api/penyelenggara/[id]", () => {
  assert.equal(mapEoTypeToBackendJenis("perusahaan"), "PT");
  assert.equal(mapEoTypeToBackendJenis("perorangan"), "PERORANGAN");
  assert.equal(mapEoTypeToBackendJenis("komunitas"), "KOMUNITAS");
  assert.equal(mapCategoryIdsToBackendLabel(["kajian", "musik"]), "Kajian & Amal, Musik & Konser");
  assert.equal(mapCategoryIdsToBackendLabel([]), null);
});

test("mapRemotePenyelenggaraToProfile clears stale local logoData when remote logo exists", () => {
  const withRemoteLogo = mapRemotePenyelenggaraToProfile(
    {
      id: 2,
      nama: "Laksana Kencana",
      logo: "/api/penyelenggara/2/logo/file?name=logo.png",
      status: "AKTIF",
    },
    {
      name: "Laksana Kencana",
      logo: "",
      logoData: "data:image/jpeg;base64,old-local-preview",
    }
  );
  assert.equal(withRemoteLogo.logo, "/api/penyelenggara/2/logo/file?name=logo.png");
  assert.equal(withRemoteLogo.logoData, "");

  const withoutRemoteLogo = mapRemotePenyelenggaraToProfile(
    {
      id: 2,
      nama: "Laksana Kencana",
      logo: null,
      status: "AKTIF",
    },
    {
      name: "Laksana Kencana",
      logo: "",
      logoData: "data:image/jpeg;base64,local-preview",
    }
  );
  assert.equal(withoutRemoteLogo.logo, "");
  assert.equal(withoutRemoteLogo.logoData, "data:image/jpeg;base64,local-preview");
});
