import BrandedLoader from "@/components/layout/branded-loader";

export default function DashboardLoading({ label = "Memuat dashboard..." }) {
  return <BrandedLoader mode="page" label={label} />;
}
