import { BRAND } from "@/constants/brand";
import TicketValidationView from "./ticket-validation-view";

export const metadata = {
  title: `Validasi Tiket - ${BRAND.name}`,
  description: `Periksa keaslian e-ticket resmi ${BRAND.name} menggunakan ID Pesanan dan alamat email pemesan.`,
};

export default function ValidasiTiketPage() {
  return <TicketValidationView />;
}
