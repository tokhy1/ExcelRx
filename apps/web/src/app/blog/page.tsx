import { getBlogPosts, getBlogCategories } from "@/lib/api";
import Link from "next/link";
import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { ArrowRight, Clock, User, Tag } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Health Blog & Clinical Guidance",
  description:
    "Expert insights, medication guides, and clinical healthcare updates from the Excel Rx clinical team.",
  alternates: { canonical: "/blog" },
};

const fallbackPosts = [
  {
    id: "1",
    title: "Understanding Hair Loss: Causes, Myths, and Evidence-Based Treatments",
    slug: "understanding-hair-loss",
    excerpt: "Hair loss affects millions of men and women. We explain the science behind male pattern baldness and what clinical treatments actually work.",
    readingTimeMinutes: 5,
    author: "Dr Zubair Gani Wani",
    category: "Men's Health",
    publishedAt: "2026-02-15T00:00:00.000Z",
  },
  {
    id: "2",
    title: "How Online Consultations Work: Safe, Doctor-Led Healthcare",
    slug: "how-online-consultations-work",
    excerpt: "Learn how registered online pharmacies ensure patient safety with GMC-registered prescriber reviews and secure dispensing.",
    readingTimeMinutes: 4,
    author: "Majd Aljeroudi MRPharmS",
    category: "Clinical Safety",
    publishedAt: "2026-02-10T00:00:00.000Z",
  },
  {
    id: "3",
    title: "Weight Management: Clinical Approaches to Sustainable Health",
    slug: "weight-management-clinical-approaches",
    excerpt: "A look at modern medically supervised weight loss programs, GLP-1 medications, and long-term metabolic health.",
    readingTimeMinutes: 6,
    author: "Dr Zubair Gani Wani",
    category: "Weight Management",
    publishedAt: "2026-02-01T00:00:00.000Z",
  },
];

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string; tag?: string }>;
}) {
  const params = await searchParams;
  const page = params.page ? parseInt(params.page, 10) : 1;
  const [apiPosts, categories] = await Promise.all([
    getBlogPosts({ page, limit: 12, category: params.category, tag: params.tag }).catch(() => []),
    getBlogCategories().catch(() => []),
  ]);

  const posts = apiPosts.length > 0 ? apiPosts : fallbackPosts;

  return (
    <>
      <section className="bg-surface-brand pt-40 pb-16 sm:pt-44 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Health Blog"
            as="h1"
            title="Health insights and clinical guidance"
            intro="Practical health advice, medication guides, and evidence-based clinical information from our pharmacy team."
          />
        </div>
      </section>

      <section className="bg-surface-brand pb-20 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post: any) => {
              const categoryName = post.tags?.[0]?.name || post.category?.name || "Healthcare";
              const readingTime = post.readingTimeMinutes || post.readingTime || 4;
              const authorName = post.author || "Clinical Team";

              return (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="group overflow-hidden rounded-3xl border border-slate-200 bg-surface-light transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand hover:shadow-xl flex flex-col justify-between"
                >
                  <div>
                    <div className="h-48 bg-gradient-to-br from-accent-brand/20 via-accent-soft/15 to-primary-brand/10 flex items-center justify-center p-6">
                      <div className="size-14 rounded-2xl bg-surface-light/80 backdrop-blur-sm flex items-center justify-center text-accent-brand shadow-sm">
                        <Tag className="size-7" />
                      </div>
                    </div>
                    <div className="p-6 sm:p-8">
                      <div className="flex items-center gap-3 text-xs font-bold text-ink-muted mb-3">
                        <span className="rounded-full bg-accent-brand/10 px-3 py-1 text-accent-brand">
                          {categoryName}
                        </span>
                        <span>{readingTime} min read</span>
                      </div>
                      <h2 className="text-xl font-extrabold text-ink-primary group-hover:text-accent-brand transition-colors">
                        {post.title}
                      </h2>
                      <p className="mt-3 text-sm leading-relaxed text-ink-secondary line-clamp-3">
                        {post.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 sm:px-8 sm:pb-8 pt-0 flex items-center justify-between text-xs font-bold text-ink-muted border-t border-slate-100 pt-4 mt-2">
                    <span>By {authorName}</span>
                    <span className="inline-flex items-center gap-1 text-accent-brand group-hover:translate-x-1 transition-transform">
                      Read article <ArrowRight className="size-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
