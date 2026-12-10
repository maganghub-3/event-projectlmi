import { BRAND } from "@/constants/brand";
import InfaqView from "./infaq-view";

export const metadata = {
  title: `Infaq Kebaikan - ${BRAND.name}`,
  description:
    "Tambahkan Infaq Kebaikan secara opsional sebelum menyelesaikan pembayaran tiketmu bersama Lembaga Manajemen Infaq.",
};

export default function CheckoutInfaqPage() {
  return <InfaqView />;
}
