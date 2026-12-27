import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Providers } from "@/app/providers";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NetworkBanner } from "@/components/layout/NetworkBanner";
import { BackendStatusBanner } from "@/components/layout/BackendStatusBanner";
import { NuqsAdapter } from "nuqs/adapters/next/app";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const description = "Open-source ERP for pharma & nutraceutical manufacturers";

// Absolute base for OG/Twitter image URLs: explicit env, else Vercel's production domain.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "PharmaFlow",
  description,
  manifest: "/site.webmanifest",
  icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    siteName: "PharmaFlow",
    title: "PharmaFlow",
    description,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "PharmaFlow dashboard" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PharmaFlow",
    description,
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn("h-full antialiased", inter.variable, mono.variable)}
    >
      <body className="min-h-full flex flex-col font-sans">
        <NuqsAdapter>
          <Providers>
            <NetworkBanner />
            <BackendStatusBanner />
            <TooltipProvider>{children}</TooltipProvider>
          </Providers>
        </NuqsAdapter>
      </body>
    </html>
  );
}
