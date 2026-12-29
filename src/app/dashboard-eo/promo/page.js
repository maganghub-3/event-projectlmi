import { BRAND } from "@/constants/brand";
import PromoView from "./promo-view";

export const metadata = {
  title: `Kode Promo - Dashboard EO ${BRAND.name}`,
  description: "Buat dan kelola voucher diskon serta kuota kode promo acara Anda.",
};

export default function EoPromoPage() {
  return <PromoView />;
}
