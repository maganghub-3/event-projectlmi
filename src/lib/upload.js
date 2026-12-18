import crypto from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";

export const UPLOAD_DIR = path.join(
  process.cwd(),
  "storage",
  "verifikasi-penyelenggara",
);

export const POSTER_UPLOAD_DIR = path.join(
  process.cwd(),
  "storage",
  "event-posters",
);

const KTP_MAX_SIZE = 5 * 1024 * 1024;
const NPWP_MAX_SIZE = 5 * 1024 * 1024;
const DOKUMEN_LEGAL_MAX_SIZE = 10 * 1024 * 1024;
const POSTER_MAX_SIZE = 5 * 1024 * 1024;

export class UploadError extends Error {}

function startsWith(buffer, bytes) {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

function detectImageExtension(buffer) {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return ".jpg";
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

function detectPdfExtension(buffer) {
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-" ? ".pdf" : null;
}

function toBuffer(file) {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new UploadError("File tidak valid");
  }
  return file.arrayBuffer().then((data) => Buffer.from(data));
}

export async function saveKtp(file) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw new UploadError("File KTP wajib diunggah");
  }
  if (file.size > KTP_MAX_SIZE) {
    throw new UploadError("Ukuran file KTP maksimal 5MB");
  }

  const buffer = await toBuffer(file);
  const extensionImage = detectImageExtension(buffer);
  const extensionPDF = detectPdfExtension(buffer);

  if (extensionImage) {
    return saveBuffer(buffer, extensionImage);
  }
  if (extensionPDF) {
    return saveBuffer(buffer, extensionPDF);
  }
  throw new UploadError(
    "File KTP harus berupa gambar JPG, PNG, WEBP, atau PDF",
  );
}

export async function saveNpwp(file) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw new UploadError("File NPWP wajib diunggah");
  }
  if (file.size > NPWP_MAX_SIZE) {
    throw new UploadError("Ukuran file NPWP maksimal 5MB");
  }

  const buffer = await toBuffer(file);
  const extensionImage = detectImageExtension(buffer);
  const extensionPDF = detectPdfExtension(buffer);

  if (extensionImage) {
    return saveBuffer(buffer, extensionImage);
  }
  if (extensionPDF) {
    return saveBuffer(buffer, extensionPDF);
  }
  throw new UploadError(
    "File NPWP harus berupa gambar JPG, PNG, WEBP, atau PDF",
  );
}

export async function saveDokumenLegal(file) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw new UploadError("File dokumen legal wajib diunggah");
  }
  if (file.size > DOKUMEN_LEGAL_MAX_SIZE) {
    throw new UploadError("Ukuran dokumen legal maksimal 10MB");
  }

  const buffer = await toBuffer(file);
  const extension = detectPdfExtension(buffer);
  if (!extension) {
    throw new UploadError("Dokumen legal harus berupa file PDF");
  }

  return saveBuffer(buffer, extension);
}

export async function savePosterEvent(file) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw new UploadError("File poster wajib diunggah");
  }
  if (file.size > POSTER_MAX_SIZE) {
    throw new UploadError("Ukuran poster maksimal 5MB");
  }

  const buffer = await toBuffer(file);
  const ext = detectImageExtension(buffer);
  if (ext !== ".jpg" && ext !== ".webp") {
    throw new UploadError("Poster harus berupa gambar JPG atau WEBP");
  }

  return saveBuffer(buffer, ext, POSTER_UPLOAD_DIR);
}

async function saveBuffer(buffer, extension, dir = UPLOAD_DIR) {
  await mkdir(dir, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomUUID()}${extension}`;
  await writeFile(path.join(dir, filename), buffer);
  return filename;
}

export function resolveUpload(filename, dir = UPLOAD_DIR) {
  if (
    typeof filename !== "string" ||
    !filename ||
    path.basename(filename) !== filename
  ) {
    return null;
  }
  const fullPath = path.resolve(dir, filename);
  const root = path.resolve(dir) + path.sep;
  return fullPath.startsWith(root) ? fullPath : null;
}

export async function deleteUpload(filename, dir = UPLOAD_DIR) {
  const fullPath = resolveUpload(filename, dir);
  if (!fullPath) return;
  await unlink(fullPath).catch(() => {});
}

export function contentTypeForUpload(filename) {
  const extension = path.extname(filename).toLowerCase();
  if (extension === ".pdf") return "application/pdf";
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  return "image/jpeg";
}
