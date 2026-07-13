import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { cn } from "@/lib/utils";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: {
    template: "%s | Film Bros Command Center",
    default: "Film Bros Command Center",
  },
  description:
    "AI-powered lead management, Voice AI, and CRM command center for Film Bros window tinting — Ontario, Canada.",
  keywords: ["window tinting", "lead management", "AI CRM", "Film Bros", "Ontario"],
  authors: [{ name: "Film Bros" }],
  creator: "Film Bros",
  openGraph: {
    type: "website",
    locale: "en_CA",
    siteName: "Film Bros Command Center",
    title: "Film Bros Command Center",
    description:
      "AI-powered lead management, Voice AI, and CRM for Film Bros.",
  },
  robots: { index: false, follow: false }, // Private dashboard — no indexing
};

export const viewport: Viewport = {
  themeColor: "#0d0d0f",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={cn(
        "dark",
        inter.variable,
        geistMono.variable,
      )}
      suppressHydrationWarning
    >
      <body
        className={cn(
          "min-h-dvh bg-[--background] text-[--foreground] antialiased",
          "font-sans selection:bg-brand-500/30 selection:text-white",
        )}
      >
        {children}
      </body>
    </html>
  );
}
