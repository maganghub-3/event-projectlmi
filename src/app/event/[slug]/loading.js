import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import { DetailPageSkeleton } from "@/components/ui/skeleton";

export default function EventDetailLoading() {
  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans">
      <Navbar />
      <main className="flex-1">
        <DetailPageSkeleton />
      </main>
      <SiteFooter />
    </div>
  );
}
