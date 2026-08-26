import { getCmsPage } from "@/lib/api";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

export const dynamic = "force-dynamic";

function renderBlock(block: { type: string; data: any; id: string }) {
  switch (block.type) {
    case "hero":
      return (
        <div key={block.id} className="bg-gradient-to-r from-primary to-primary-light text-white rounded-2xl p-8 sm:p-12 lg:p-16 text-center mb-10">
          {block.data?.heading && <h1 className="font-display text-display-md sm:text-display-lg font-bold mb-4">{block.data.heading}</h1>}
          {block.data?.subheading && <p className="text-lg sm:text-xl opacity-90 max-w-2xl mx-auto">{block.data.subheading}</p>}
        </div>
      );
    case "faq":
      return (
        <div key={block.id} className="mb-10">
          {block.data?.title && <h2 className="font-display text-display-sm font-bold text-text-primary mb-5">{block.data.title}</h2>}
          <div className="space-y-3">
            {block.data?.faqs?.map((faq: any, i: number) => (
              <details key={i} className="group bg-white rounded-xl border border-gray-100 overflow-hidden">
                <summary className="flex items-center justify-between p-5 cursor-pointer list-none font-medium text-text-primary">
                  {faq.q}
                  <svg className="w-5 h-5 text-text-muted flex-shrink-0 transition-transform group-open:rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                </summary>
                <div className="px-5 pb-5"><p className="text-sm text-text-secondary leading-relaxed">{faq.a}</p></div>
              </details>
            ))}
          </div>
        </div>
      );
    case "testimonials":
      return (
        <div key={block.id} className="mb-10">
          {block.data?.title && <h2 className="font-display text-display-sm font-bold text-text-primary mb-5">{block.data.title}</h2>}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {block.data?.items?.map((t: any, i: number) => (
              <div key={i} className="bg-white rounded-xl p-5 border border-gray-100 shadow-card">
                <div className="flex text-secondary mb-2">{"★".repeat(t.rating || 5)}</div>
                <p className="text-sm text-text-secondary italic">&ldquo;{t.text}&rdquo;</p>
                <p className="text-xs text-text-primary mt-2 font-medium">&mdash; {t.author}</p>
              </div>
            ))}
          </div>
        </div>
      );
    case "content":
      return (
        <div key={block.id} className="prose prose-lg max-w-none mb-10" dangerouslySetInnerHTML={{ __html: sanitizeHtml(block.data?.html || "") }} />
      );
    default:
      return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const page = await getCmsPage(slug);
    return {
      title: page.seo?.title || page.title,
      description: page.seo?.description || "",
      alternates: { canonical: `/${slug}` },
      openGraph: { title: page.seo?.title || page.title, description: page.seo?.description || "", images: page.seo?.ogImageUrl ? [page.seo.ogImageUrl] : [] },
    };
  } catch {
    return { title: "Page Not Found" };
  }
}

export default async function CmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let page;
  try {
    page = await getCmsPage(slug);
  } catch {
    notFound();
  }

  const webPageLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: page.title,
    description: page.seo?.description || "",
    url: `${SITE_URL}/${slug}`,
  };

  const faqLd =
    slug === "faq"
      ? (() => {
          const faqs: Array<{ q: string; a: string }> = [];
          for (const block of page.blocks || []) {
            if (block.type === "faq" && Array.isArray(block.data?.faqs)) {
              for (const f of block.data.faqs) {
                if (f?.q && f?.a) faqs.push({ q: f.q, a: f.a });
              }
            }
          }
          if (faqs.length === 0) return null;
          return {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          };
        })()
      : null;

  return (
    <div className="bg-surface-warm min-h-screen">
      <JsonLd data={webPageLd} />
      {faqLd && <JsonLd data={faqLd} />}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {page.blocks && page.blocks.length > 0 ? (
          page.blocks.sort((a: any, b: any) => a.orderIndex - b.orderIndex).map(renderBlock)
        ) : (
          <div className="prose prose-lg max-w-none">
            <h1 className="font-display text-display-md font-bold text-text-primary mb-6">{page.title}</h1>
            {page.content && typeof page.content === "object" && page.content.html && (
              <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.content.html) }} />
            )}
            {page.content && typeof page.content === "string" && (
              <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.content) }} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
