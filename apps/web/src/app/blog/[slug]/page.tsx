import { getBlogPost } from "@/lib/api";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { marked } from "marked";
import { JsonLd } from "@/components/json-ld";
import { ImageWithFallback } from "@/components/image-with-fallback";
import { optimizeImageUrl } from "@/lib/image";
import { SectionHeading, SafetyStrip, Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@excelrx/ui";
import { ArrowLeft, Clock, Calendar, BookOpen } from "lucide-react";

const SITE_URL = process.env.FRONTEND_URL ?? "http://localhost:8080";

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
    const post = await getBlogPost(slug).catch(() => null);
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
  const post = await getBlogPost(slug).catch(() => null);
  if (!post) {
    notFound();
  }

  let parsedMeta: any = {};
  try {
    parsedMeta = typeof post.metadata === "string" ? JSON.parse(post.metadata) : (post.metadata || {});
  } catch {}

  const coverImage = parsedMeta.coverImage || (post as any).coverImage || (post as any).coverImageUrl;
  const categoryName = post.tags?.[0]?.name || (post as any).category?.name || "Health Guidance";
  const authorName = parsedMeta.author || (post as any).author || "Excel Rx Clinical Team";
  const readingTime = post.readingTimeMinutes || (post as any).readingTime || 4;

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
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-slate-200/80 mb-10 shadow-xs bg-gradient-to-br from-accent-brand/20 via-accent-soft/15 to-primary-brand/10 flex items-center justify-center">
              <ImageWithFallback
                src={coverImage ? optimizeImageUrl(coverImage) : null}
                alt={post.title}
                fill
                sizes="(max-width: 896px) 100vw, 896px"
                className="object-cover"
                priority
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-accent-brand/10 via-accent-soft/10 to-primary-brand/5">
                    <div className="size-16 rounded-3xl bg-surface-light/90 backdrop-blur-sm flex items-center justify-center text-accent-brand shadow-sm border border-slate-100">
                      <BookOpen className="size-8" />
                    </div>
                  </div>
                }
              />
            </div>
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
