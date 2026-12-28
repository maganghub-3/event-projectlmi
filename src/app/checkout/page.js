import Script from "next/script";
import { BRAND } from "@/constants/brand";
import CheckoutView from "./checkout-view";

export const metadata = {
  title: `Checkout Tiket - ${BRAND.name}`,
  description: "Ringkasan pesanan, data pembeli, dan pembayaran tiket event.",
};

export default function CheckoutPage() {
  const isProduction =
    String(process.env.MIDTRANS_IS_PRODUCTION).toLowerCase() === "true";
  const snapSrc = isProduction
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";
  const clientKey = process.env.MIDTRANS_CLIENT_KEY || "";

  return (
    <>
      {clientKey ? (
        <Script
          src={snapSrc}
          data-client-key={clientKey}
          strategy="afterInteractive"
        />
      ) : null}
      <CheckoutView />
    </>
  );
}
