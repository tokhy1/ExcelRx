import { getBlogPosts, getBlogCategories } from "@/lib/api";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Health Blog",
  description:
    "Expert insights, medication guides, and the latest in pharmacy healthcare from the ExcelRx clinical team.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string; tag?: string }>;
}) {
  if (!(await isFeatureEnabled("blog"))) notFound();
  const params = await searchParams;
  const page = params.page ? parseInt(params.page, 10) : 1;
  const [posts, categories] = await Promise.all([
    getBlogPosts({ page, limit: 12, category: params.category, tag: params.tag }),
    getBlogCategories(),
  ]);

  return (
    <div className="bg-surface-warm min-h-screen">
      <div className="container-page py-10 sm:py-14">
        <div className="max-w-2xl mb-10">
          <h1 className="heading-lg mb-3">Health Blog</h1>
          <p className="text-body-lg">
            Expert insights, medication guides, and the latest in pharmacy healthcare.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          <aside className="lg:w-64 shrink-0 order-2 lg:order-1">
            <div className="bg-white rounded-2xl shadow-card p-5 lg:sticky lg:top-24">
              <h3 className="font-display text-sm font-semibold text-text-primary uppercase tracking-wider mb-3">
                Categories
              </h3>
              <ul className="space-y-1">
                <li>
                  <Link
                    href="/blog"
                    className={`block px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                      !params.category ? "bg-primary/10 text-primary" : "text-text-secondary hover:bg-gray-50"
                    }`}
                  >
                    All Posts
                  </Link>
                </li>
                {categories.map((cat: any) => (
                  <li key={cat.id}>
                    <Link
                      href={`/blog?category=${cat.slug}`}
                      className={`block px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        params.category === cat.slug ? "bg-primary/10 text-primary" : "text-text-secondary hover:bg-gray-50"
                      }`}
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <main className="flex-1 order-1 lg:order-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {posts.map((post: any, i: number) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className={`card-product group ${i === 0 ? "md:col-span-2" : ""}`}
                >
                  <div className={`bg-gradient-to-br from-primary/5 to-secondary/10 flex items-center justify-center ${i === 0 ? "aspect-[21/9]" : "aspect-[16/9]"} overflow-hidden`}>
                    <svg className="w-12 h-12 text-primary/15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                    </svg>
                  </div>
                  <div className="p-5">
                    {post.category && (
                      <span className="text-xs font-medium text-secondary uppercase tracking-wide">
                        {post.category.name}
                      </span>
                    )}
                    <h2 className={`font-display font-semibold text-text-primary group-hover:text-primary transition-colors mt-1 mb-2 ${i === 0 ? "text-xl" : "text-lg"}`}>
                      {post.title}
                    </h2>
                    {post.excerpt && (
                      <p className="text-sm text-text-secondary line-clamp-2 mb-3">{post.excerpt}</p>
                    )}
                    <div className="flex items-center gap-3 text-xs text-text-muted">
                      {post.readingTimeMinutes && <span>{post.readingTimeMinutes} min read</span>}
                      {post.publishedAt && (
                        <time>{new Date(post.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            {posts.length === 0 && (
              <p className="text-text-secondary text-center py-16">No blog posts found.</p>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
