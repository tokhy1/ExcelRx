import { getBlogPost } from "@/lib/api";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const post = await getBlogPost(slug);
    return { title: post.title, description: post.excerpt || "" };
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
  let post;
  try {
    post = await getBlogPost(slug);
  } catch {
    notFound();
  }

  return (
    <div className="bg-surface-warm min-h-screen">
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
          {post.content && typeof post.content === "object" && post.content.html && (
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content.html) }} />
          )}
          {post.content && typeof post.content === "string" && (
            <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content) }} />
          )}
          {!post.content && (
            <p className="text-text-secondary">No content available.</p>
          )}
        </div>
      </article>
    </div>
  );
}
