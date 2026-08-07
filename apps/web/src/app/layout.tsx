import "./global.css";

import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { CSPostHogProvider } from "./providers";
import { AuthProvider } from "@/providers/auth-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CookieConsent } from "@/components/cookie-consent";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ExcelRx — UK Online Pharmacy",
    template: "%s | ExcelRx",
  },
  description:
    "GPhC-registered online pharmacy. Expert medical consultations, prescriptions, and treatments delivered discreetly across the UK.",
  metadataBase: process.env.FRONTEND_URL
    ? new URL(process.env.FRONTEND_URL)
    : undefined,
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName: "ExcelRx",
  },
};

const isLaunched = process.env.FEATURE_PUBLIC_LAUNCH === "true";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <CSPostHogProvider>
        <body className="font-body bg-surface-warm text-text-primary min-h-screen flex flex-col">
          <AuthProvider>
            {isLaunched ? (
              <>
                <Header />
                <main className="flex-1">{children}</main>
                <Footer />
                <CookieConsent />
              </>
            ) : (
              children
            )}
          </AuthProvider>
        </body>
      </CSPostHogProvider>
    </html>
  );
}
