import { BRAND } from "@/constants/brand";
import TermsView from "./terms-view";

export const metadata = {
  title: `Syarat & Ketentuan - ${BRAND.name}`,
  description: `Syarat dan ketentuan penggunaan platform tiket, event, dan infaq kebaikan ${BRAND.name} (Lembaga Manajemen Infaq).`,
};

export default function SyaratDanKetentuanPage() {
  return <TermsView />;
}
