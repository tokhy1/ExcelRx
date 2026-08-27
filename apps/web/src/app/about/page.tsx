import { sanitizeHtml } from "@/lib/sanitize-html";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Us",
  alternates: { canonical: "/about" },
};

const CONTENT =
  "<h2>About ExcelRx</h2><p>We are a UK-regulated online pharmacy providing safe, convenient access to prescription treatments.</p>";

export default function AboutPage() {
  return (
    <div className="bg-surface-warm min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div
          className="prose prose-lg max-w-none"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(CONTENT) }}
        />
      </div>
    </div>
  );
}
