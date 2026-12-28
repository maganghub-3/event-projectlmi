import { BRAND } from "@/constants/brand";
import BlogListClient from "./BlogListClient";

export const metadata = {
  title: `Blog & Berita | ${BRAND.name}`,
  description: `Kumpulan berita terbaru, dokumentasi acara, dan cerita kolaborasi penyelenggara event di ${BRAND.name}.`,
};

export default function BlogIndexPage() {
  return <BlogListClient />;
}
