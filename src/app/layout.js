import { Suspense } from "react";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/constants/brand";
import { Toaster } from "@/components/ui/sonner";
import RouteProgressBar from "@/components/layout/route-progress-bar";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

export const metadata = {
  title: BRAND.name,
  description: BRAND.description,
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${poppins.variable} antialiased`}
    >
      <body className="min-h-screen flex flex-col">
        <Suspense fallback={null}>
          <RouteProgressBar />
        </Suspense>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
