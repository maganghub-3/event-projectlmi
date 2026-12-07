import EoDetailView from "./eo-detail-view";

export const metadata = {
  title: "Detail Penyelenggara - Super Admin LMI Event",
};

export default async function AdminEoDetailPage({ params }) {
  const { id } = await params;
  return <EoDetailView id={id} />;
}
