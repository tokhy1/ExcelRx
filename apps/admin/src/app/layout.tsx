import "./global.css";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ExcelRx — Admin Dashboard",
  description: "Admin dashboard for ExcelRx online pharmacy.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}