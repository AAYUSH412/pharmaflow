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

export const metadata: Metadata = {
  title: "PharmaFlow",
  description: "Open-source ERP for pharma & nutraceutical manufacturers",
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
