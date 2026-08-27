import { sanitizeHtml } from "@/lib/sanitize-html";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  alternates: { canonical: "/terms" },
};

const CONTENT =
  "<h2>Terms & Conditions</h2><p>Please read these terms carefully before using our service.</p>";

export default function TermsPage() {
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
