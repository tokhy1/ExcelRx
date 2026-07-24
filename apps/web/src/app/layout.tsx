import "./global.css";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ExcelRx — Online Pharmacy & Prescriptions",
  description: "Get expert medical consultations, prescriptions, and treatments delivered discreetly.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}