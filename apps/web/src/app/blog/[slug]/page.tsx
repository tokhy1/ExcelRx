import { getBlogPost } from "@/lib/api";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { marked } from "marked";
import { JsonLd } from "@/components/json-ld";
import { SectionHeading, SafetyStrip, Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@excelrx/ui";
import { ArrowLeft, Clock, User, Calendar } from "lucide-react";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

const fallbackBlogArticles: Record<string, any> = {
  "understanding-hair-loss": {
    id: "1",
    title: "Understanding Hair Loss: Causes, Myths, and Evidence-Based Treatments",
    slug: "understanding-hair-loss",
    excerpt: "Hair loss affects millions of men and women. We explain the science behind male pattern baldness and what clinical treatments actually work.",
    author: "Dr Zubair Gani Wani",
    category: "Men's Health",
    readingTimeMinutes: 5,
    publishedAt: "2026-02-15T00:00:00.000Z",
    content: `## What Causes Male Pattern Baldness?

Androgenetic alopecia, commonly referred to as male pattern baldness, is the most common cause of hair loss in men. It is primarily driven by a genetic sensitivity to dihydrotestosterone (DHT), a potent derivative of testosterone.

When DHT binds to receptors in genetically susceptible hair follicles, it triggers a process known as miniaturisation. Over successive growth cycles:
- The growth phase (anagen) becomes shorter
- The resting phase (telogen) becomes longer
- The follicle shrinks in size, producing thinner and shorter hairs
- Eventually, the follicle ceases producing visible hair altogether

## Clinically Proven Treatments

There are two primary medications licensed in the UK with robust clinical trial evidence:

1. **Finasteride (Oral 1mg daily):** A 5-alpha reductase inhibitor that blocks the conversion of testosterone into DHT, reducing serum and scalp DHT levels by approximately 60-70%. Clinical trials show that finasteride stops further hair loss in over 80% of men and stimulates regrowth in a significant proportion.
2. **Minoxidil (Topical solution or foam):** A vasodilator and potassium channel opener that increases blood flow, oxygen, and nutrient delivery to miniaturised hair follicles, prolonging the anagen growth phase.

## When to Seek Medical Advice

Starting treatment early before hair follicles become permanently dormant yields the best clinical outcomes. If you notice a receding hairline or thinning on the crown, an online medical consultation with our clinical team can evaluate your suitability for prescription treatments.`,
  },
  "how-online-consultations-work": {
    id: "2",
    title: "How Online Consultations Work: Safe, Doctor-Led Healthcare",
    slug: "how-online-consultations-work",
    excerpt: "Learn how registered online pharmacies ensure patient safety with GMC-registered prescriber reviews and secure dispensing.",
    author: "Majd Aljeroudi MRPharmS",
    category: "Clinical Safety",
    readingTimeMinutes: 4,
    publishedAt: "2026-02-10T00:00:00.000Z",
    content: `## The Evolution of Digital Pharmacy

Digital healthcare allows patients to access clinical assessments and authentic prescription medications with privacy and convenience. However, patient safety requires strict adherence to regulatory standards set by the General Pharmaceutical Council (GPhC) and Healthcare Inspectorate Wales (HIW).

## The Clinical Pathway

1. **Confidential Online Questionnaire:** You provide details regarding your symptoms, medical history, concurrent conditions, allergies, and existing medications.
2. **GMC Doctor Assessment:** Every consultation is personally reviewed by a registered prescriber. Algorithms never decide whether a medicine is issued.
3. **Identity Verification:** Robust electronic ID checks ensure medications reach the verified patient.
4. **Registered Pharmacy Dispensing:** Prescriptions are checked, labelled, and packed at our Cardiff premises under Superintendent Pharmacist oversight.
5. **Tracked Plain Packaging:** Delivery via Royal Mail or DPD in plain, discreet packaging.`,
  },
  "weight-management-clinical-approaches": {
    id: "3",
    title: "Weight Management: Clinical Approaches to Sustainable Health",
    slug: "weight-management-clinical-approaches",
    excerpt: "A look at modern medically supervised weight loss programs, GLP-1 medications, and long-term metabolic health.",
    author: "Dr Zubair Gani Wani",
    category: "Weight Management",
    readingTimeMinutes: 6,
    publishedAt: "2026-02-01T00:00:00.000Z",
    content: `## Modern Medical Weight Management

Obesity is recognised as a complex, chronic metabolic condition rather than simply a matter of willpower. Hormonal signals between the gut and the brain regulate appetite, fullness, and energy balance.

## The Role of GLP-1 Receptor Agonists

GLP-1 (glucagon-like peptide-1) is a naturally occurring incretin hormone released by the intestines in response to food intake. Medically approved GLP-1 receptor agonists:
- Slow gastric emptying, prolonging satiety
- Target brain appetite centres to reduce hunger and food cravings
- Improve insulin sensitivity and glycaemic control

When combined with lifestyle, dietary, and physical activity support, clinical trials have shown meaningful and sustained weight reduction.`,
  },
};

function renderPostContent(content: unknown): ReactNode {
  if (!content) return <p className="text-ink-secondary">No content available.</p>;
  if (typeof content === "string") {
    const html = marked.parse(content, { async: false }) as string;
    return <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
  }
  if (typeof content === "object") {
    const c = content as Record<string, unknown>;
    if (typeof c.html === "string" && c.html.trim()) {
      return <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(c.html) }} />;
    }
    if (c.format === "markdown" && typeof c.body === "string" && c.body.trim()) {
      const html = marked.parse(c.body, { async: false }) as string;
      return <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
    }
  }
  return <p className="text-ink-secondary">No content available.</p>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const post = (await getBlogPost(slug).catch(() => null)) || fallbackBlogArticles[slug];
    if (!post) return { title: "Article Not Found" };
    return {
      title: `${post.title} — Excel Rx Health Blog`,
      description: post.excerpt || "",
      alternates: { canonical: `${SITE_URL}/blog/${slug}` },
      openGraph: {
        type: "article",
        title: post.title,
        description: post.excerpt || "",
        url: `${SITE_URL}/blog/${slug}`,
        siteName: "Excel Rx",
        locale: "en_GB",
      },
      twitter: {
        card: "summary_large_image",
        title: post.title,
        description: post.excerpt || "",
      },
    };
  } catch {
    return { title: "Article Not Found" };
  }
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let post = (await getBlogPost(slug).catch(() => null)) || fallbackBlogArticles[slug];
  if (!post) {
    notFound();
  }

  const categoryName = post.tags?.[0]?.name || post.category || "Health Guidance";
  const authorName = post.author || "Excel Rx Clinical Team";
  const readingTime = post.readingTimeMinutes || post.readingTime || 4;

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt ?? "",
    datePublished: post.publishedAt,
    author: { "@type": "Person", name: authorName },
    publisher: { "@type": "MedicalOrganization", name: "Excel Rx" },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blog",
        item: `${SITE_URL}/blog`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: post.title,
        item: `${SITE_URL}/blog/${slug}`,
      },
    ],
  };

  return (
    <>
      <JsonLd data={articleLd} />
      <JsonLd data={breadcrumbLd} />

      <section className="bg-surface-brand pt-36 pb-12 sm:pt-40 sm:pb-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/">Home</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/blog">Blog</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{post.title}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-ink-muted mb-4">
            <span className="rounded-full bg-accent-brand/10 px-3 py-1 text-accent-brand">
              {categoryName}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" />
              {readingTime} min read
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Calendar className="size-3.5" />
              {post.publishedAt ? new Date(post.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "Recent"}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-ink-primary leading-tight tracking-tight">
            {post.title}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-ink-secondary leading-relaxed font-semibold">
            By {authorName}
          </p>
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <article className="rounded-3xl border border-slate-200 bg-surface-light p-8 sm:p-12 shadow-sm">
            <div className="prose prose-lg max-w-none text-ink-primary prose-headings:font-extrabold prose-headings:text-ink-primary prose-p:text-ink-secondary prose-p:leading-relaxed prose-li:text-ink-secondary prose-strong:text-ink-primary prose-a:text-accent-brand prose-a:font-bold">
              {renderPostContent(post.content)}
            </div>

            <div className="mt-12 pt-8 border-t border-slate-200 flex items-center justify-between">
              <Link
                href="/blog"
                className="inline-flex items-center gap-2 text-sm font-bold text-accent-brand hover:underline"
              >
                <ArrowLeft className="size-4" /> Back to all articles
              </Link>
              <Link
                href="/treatments"
                className="inline-flex items-center gap-2 rounded-full bg-primary-brand px-6 py-2.5 text-xs font-bold text-surface-brand hover:bg-accent-brand hover:text-ink-primary transition-colors"
              >
                Start a consultation
              </Link>
            </div>
          </article>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
