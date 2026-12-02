import type { Metadata, Viewport } from "next";
import "./globals.css";
import ModelAssets from "@/components/paper/ModelAssets";

export const metadata: Metadata = {
  title: "Paper — AI Page Studio",
  description: "Create and refine web pages with AI.",
  verification: { google: "RwEH0-azvvioMeMjiGZrCMvBCTC05vBoZw-9rGhz_lg" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <ModelAssets />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@300;400;500&display=swap" rel="stylesheet" />
        <link href="/legacy.css" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
