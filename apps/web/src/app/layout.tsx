import "./global.css";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ExcelRx — Online Pharmacy & Prescriptions",
  description: "Get expert medical consultations, prescriptions, and treatments delivered discreetly.",
};

import { CSPostHogProvider } from "./providers";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <CSPostHogProvider>
        <body>{children}</body>
      </CSPostHogProvider>
    </html>
  );
}