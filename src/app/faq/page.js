import { BRAND } from "@/constants/brand";
import FaqView from "./faq-view";

export const metadata = {
  title: `Pusat Bantuan & FAQ - ${BRAND.name}`,
  description: `Temukan jawaban cepat seputar pemesanan tiket, pembayaran, Infaq Kebaikan, refund, serta pendaftaran penyelenggara di ${BRAND.name}.`,
};

export default function FaqPage() {
  return <FaqView />;
}
