import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import { CheckoutSkeleton } from "@/components/ui/skeleton";

export default function CheckoutLoading() {
  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans">
      <Navbar />
      <main className="max-w-5xl mx-auto w-full flex-1 px-4 sm:px-6 py-8 pb-16">
        <CheckoutSkeleton />
      </main>
      <SiteFooter />
    </div>
  );
}
