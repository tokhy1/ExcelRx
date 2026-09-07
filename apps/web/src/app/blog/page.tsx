import { getBlogPosts, getBlogCategories } from "@/lib/api";
import Link from "next/link";
import type { Metadata } from "next";
import { SectionHeading, SafetyStrip } from "@excelrx/ui";
import { ImageWithFallback } from "@/components/image-with-fallback";
import { optimizeImageUrl } from "@/lib/image";
import { ArrowRight, Clock, Tag, BookOpen } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Health Blog & Clinical Guidance",
  description:
    "Expert insights, medication guides, and clinical healthcare updates from the Excel Rx clinical team.",
  alternates: { canonical: "/blog" },
};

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

  const posts = apiPosts || [];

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
          {posts.length > 0 ? (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post: any) => {
                let parsedMeta: any = {};
                try {
                  parsedMeta = typeof post.metadata === "string" ? JSON.parse(post.metadata) : (post.metadata || {});
                } catch {}

                const coverImage = parsedMeta.coverImage || post.coverImage || post.coverImageUrl;
                const categoryName = post.tags?.[0]?.name || post.category?.name || "Healthcare";
                const readingTime = post.readingTimeMinutes || post.readingTime || 4;
                const authorName = parsedMeta.author || post.author || "Clinical Team";

                return (
                  <Link
                    key={post.id}
                    href={`/blog/${post.slug}`}
                    className="group overflow-hidden rounded-3xl border border-slate-200 bg-surface-light transition-all duration-300 hover:-translate-y-1 hover:border-accent-brand hover:shadow-xl flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-accent-brand/20 via-accent-soft/15 to-primary-brand/10 flex items-center justify-center">
                        <ImageWithFallback
                          src={coverImage ? optimizeImageUrl(coverImage) : null}
                          alt={post.title}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          fallback={
                            <div className="size-14 rounded-2xl bg-surface-light/80 backdrop-blur-sm flex items-center justify-center text-accent-brand shadow-sm">
                              <Tag className="size-7" />
                            </div>
                          }
                        />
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
          ) : (
            <div className="mx-auto max-w-md text-center py-16">
              <div className="size-16 rounded-3xl bg-surface-light border border-slate-200 flex items-center justify-center mx-auto text-accent-brand mb-4 shadow-xs">
                <BookOpen className="size-8" />
              </div>
              <h3 className="text-lg font-extrabold text-ink-primary">No articles published yet</h3>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                Check back soon for clinical guidance and pharmacy news.
              </p>
            </div>
          )}
        </div>
      </section>

      <SafetyStrip />
    </>
  );
}
