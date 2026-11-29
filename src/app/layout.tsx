import type { Metadata, Viewport } from "next";
import { Newsreader, Source_Sans_3 } from "next/font/google";
import { ThemeSync } from "@/components/ThemeSync";
import { APPEARANCE_INIT_SCRIPT } from "@/lib/appearance";
import "./globals.css";

const sourceSans3 = Source_Sans_3({
  variable: "--font-body-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const newsreader = Newsreader({
  variable: "--font-editorial-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://smartsari.my.id"),
  title: "SmartSari by AirEvo | Cari Jurnal, Buku & Novel Terbuka",
  description:
    "SmartSari by AirEvo: cari artikel ilmiah, buku ajar, dan novel terbuka, baca langsung dalam bahasa Indonesia, pahami poin pentingnya, dan rapikan daftar pustaka.",
  creator: "AirEvo",
  publisher: "AirEvo",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "SmartSari | Cari Jurnal, Buku & Novel Terbuka",
    description:
      "Cari artikel ilmiah, buku ajar, dan novel terbuka, baca langsung dalam bahasa Indonesia, pahami poin pentingnya, dan ekspor ke Word.",
    url: "https://smartsari.my.id",
    siteName: "SmartSari",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "SmartSari",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "SmartSari | Cari Jurnal, Buku & Novel Terbuka",
    description:
      "Cari artikel ilmiah, buku ajar, dan novel terbuka, baca langsung dalam bahasa Indonesia, dan ekspor ke Word.",
    images: ["/icons/icon-512.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SmartSari",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#F9FAFB",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-theme="light"
      data-palette="indigo"
      suppressHydrationWarning
      className={`${sourceSans3.variable} ${newsreader.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: APPEARANCE_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-full bg-canvas text-ink font-sans">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
