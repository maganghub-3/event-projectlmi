import { BRAND } from "@/constants/brand";
import PrivacyView from "./privacy-view";

export const metadata = {
  title: `Kebijakan Privasi - ${BRAND.name}`,
  description: `Kebijakan privasi dan perlindungan data pribadi pengguna, pembeli tiket, serta penyelenggara acara di ${BRAND.name} (Lembaga Manajemen Infaq).`,
};

export default function KebijakanPrivasiPage() {
  return <PrivacyView />;
}
