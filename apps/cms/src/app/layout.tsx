import type { ReactNode } from "react";

export const metadata = {
  title: "ExcelRx CMS",
  description: "Deferred Payload CMS workspace for ExcelRx.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
