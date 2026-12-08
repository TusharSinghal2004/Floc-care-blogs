import type { Metadata } from "next";
import { Suspense } from "react";
import { RouteLoader } from "@/components/RouteLoader";
import "./globals.css";

export const metadata: Metadata = {
  title: "BrandPress AI — Multi-Page Branded Blog & Webpage Generator",
  description:
    "Generate, customize, host, and export 10-page AI-written branded blog portals from your company name, logo, and brand hex color.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Suspense fallback={null}>
          <RouteLoader />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
