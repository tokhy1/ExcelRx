import { sanitizeHtml } from "@/lib/sanitize-html";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy-policy" },
};

const CONTENT =
  "<h2>Privacy Policy</h2><p>We take your privacy seriously. This policy explains how we collect, use, and protect your personal data.</p>";

export default function PrivacyPolicyPage() {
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
