import { getBlogPost } from "@/lib/api";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { marked } from "marked";
import { JsonLd } from "@/components/json-ld";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

function renderPostContent(content: unknown): ReactNode {
  if (!content) return <p className="text-text-secondary">No content available.</p>;
  if (typeof content === "string") {
    if (!content.trim()) return <p className="text-text-secondary">No content available.</p>;
    return <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }} />;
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
  return <p className="text-text-secondary">No content available.</p>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!(await isFeatureEnabled("blog"))) return { title: "Post Not Found" };
  try {
    const post = await getBlogPost(slug);
    return {
      title: post.title,
      description: post.excerpt || post.seo?.description || "",
      alternates: { canonical: `/blog/${slug}` },
    };
  } catch {
    return { title: "Post Not Found" };
  }
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!(await isFeatureEnabled("blog"))) notFound();
  let post;
  try {
    post = await getBlogPost(slug);
  } catch {
    notFound();
  }

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt ?? "",
    datePublished: post.publishedAt,
    publisher: { "@type": "Organization", name: "ExcelRx" },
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
    <div className="bg-surface-warm min-h-screen">
      <JsonLd data={articleLd} />
      <JsonLd data={breadcrumbLd} />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <nav className="flex items-center gap-2 text-sm text-text-secondary mb-6">
          <Link href="/blog" className="hover:text-primary transition-colors">Blog</Link>
          <svg className="w-4 h-4 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          <span className="text-text-primary font-medium truncate">{post.title}</span>
        </nav>

        {post.tags && post.tags.length > 0 && (
          <div className="flex gap-2 mb-4">
            {post.tags.map((tag: any) => (
              <Link
                key={tag.id}
                href={`/blog?tag=${tag.slug}`}
                className="px-2.5 py-0.5 bg-primary/10 text-primary rounded-full text-xs font-medium hover:bg-primary/15 transition-colors"
              >
                {tag.name}
              </Link>
            ))}
          </div>
        )}

        <h1 className="font-display text-display-sm sm:text-display-md font-bold text-text-primary mb-4">
          {post.title}
        </h1>

        <div className="flex items-center gap-4 text-sm text-text-muted mb-8 pb-8 border-b border-gray-100">
          {post.readingTimeMinutes && (
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
              {post.readingTimeMinutes} min read
            </span>
          )}
          {post.publishedAt && (
            <time>{new Date(post.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
          )}
        </div>

        <div className="prose prose-lg max-w-none text-text-primary prose-headings:font-display prose-headings:text-text-primary prose-a:text-primary prose-a:no-underline hover:prose-a:underline">
          {renderPostContent(post.content)}
        </div>
      </article>
    </div>
  );
}
