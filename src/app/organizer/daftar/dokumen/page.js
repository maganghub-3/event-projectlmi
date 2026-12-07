import EoStep2Documents from "./eo-step2-documents";

export const metadata = {
  title: "Tahap 2: Unggah Dokumen & Rekening EO - LMI Event",
  description:
    "Unggah dokumen legalitas penyelenggara (KTP, SK/NIB, NPWP) dan rekening pencairan untuk ditinjau Super Admin LMI Event.",
};

export default function OrganizerRegistrationStep2Page() {
  return <EoStep2Documents />;
}
