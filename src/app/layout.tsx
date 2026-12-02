import type { Metadata, Viewport } from "next";
import "./globals.css";
import ModelAssets from "@/components/paper/ModelAssets";

const siteUrl = "https://waraq.bmg-inc.web.id";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "وَرَّاق | صانع صفحات ومواقع بالذكاء الاصطناعي", template: "%s | وَرَّاق" },
  description: "وَرَّاق أداة عربية لصناعة صفحات ومواقع الويب بالذكاء الاصطناعي. صف فكرتك، أنشئ صفحة جاهزة، شاهد المعاينة، وعدّل التصميم ثم حمّل النتيجة.",
  applicationName: "وَرَّاق",
  keywords: ["وراق", "وَرَّاق", "صنع صفحة بالذكاء الاصطناعي", "إنشاء مواقع بالذكاء الاصطناعي", "صانع صفحات AI", "صفحات جاهزة", "شات AI", "AI page builder", "AI website builder"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website", url: siteUrl, siteName: "وَرَّاق",
    title: "وَرَّاق | صانع صفحات ومواقع بالذكاء الاصطناعي",
    description: "حوّل فكرتك إلى صفحة ويب بالذكاء الاصطناعي، عاينها وعدّلها ثم حمّلها.",
    locale: "ar",
  },
  twitter: { card: "summary", title: "وَرَّاق | صانع صفحات ومواقع بالذكاء الاصطناعي", description: "أنشئ صفحات ومواقع ويب بالذكاء الاصطناعي باستخدام وَرَّاق." },
  verification: { google: "RwEH0-azvvioMeMjiGZrCMvBCTC05vBoZw-9rGhz_lg" },
  robots: {
    index: true, follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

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
