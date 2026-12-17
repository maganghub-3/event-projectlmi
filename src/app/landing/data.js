import { EVENT_CATEGORIES } from "@/constants/event-categories";

export const CATEGORIES = [
  { id: "all", name: "Semua Kategori", count: "0 event" },
  ...EVENT_CATEGORIES.map((category) => ({
    id: category.id,
    name: category.label,
    count: "0 event",
  })),
];

export const SAMPLE_TSHIRT_SIZE_GUIDE = {
  fitNote: "Regular Fit (Unisex) • Cotton Combed 24s",
  tolerance: "±1–2 cm",
  extraNote: "Lingkar dada = 2 × lebar dada pada tabel di atas.",
  rows: [
    { size: "XS", width: 45, length: 65 },
    { size: "S", width: 47, length: 67 },
    { size: "M", width: 50, length: 70 },
    { size: "L", width: 53, length: 73 },
    { size: "XL", width: 56, length: 75 },
    { size: "XXL", width: 59, length: 77 },
  ],
};

// Seluruh data dummy event sudah dihapus; katalog event kini diambil dari API riil (`/api/events`).
export const INITIAL_EVENTS = [];

export function getEventBySlug(slug) {
  return INITIAL_EVENTS.find((event) => event.slug === slug) || null;
}
