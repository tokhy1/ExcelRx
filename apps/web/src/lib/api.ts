// Server-side API URL — must be absolute (http://api:4000/api/v1 in Docker).
// NEXT_PUBLIC_API_URL is relative (/api) for browser use only.
// This module runs on the server (SSR), so it needs the Docker DNS name.
const API_URL = process.env.API_URL || "http://localhost:4000/api/v1";

async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${API_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

export interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isPrescriptionOnly: boolean;
  status: string;
  createdAt: string;
  minPrice: string | null;
  image: string | null;
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isPrescriptionOnly: boolean;
  categoryId: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  category: { id: string; name: string; slug: string } | null;
  variants: Array<{
    variant: {
      id: string;
      productId: string;
      sku: string;
      strength: string | null;
      packSize: string | null;
      price: string;
      compareAtPrice: string | null;
      status: string;
    };
    inv: {
      id: string;
      variantId: string;
      quantity: number;
      lowStockThreshold: number;
    } | null;
  }>;
  images: Array<{
    id: string;
    url: string;
    altText: string | null;
    orderIndex: number;
  }>;
}

export interface ProductReview {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  createdAt: string;
  userFirstName: string | null;
}

export interface ProductReviewsResponse {
  items: ProductReview[];
  total: number;
  averageRating: number;
}

export interface Treatment {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
}

export interface CmsPage {
  id: string;
  title: string;
  slug: string;
  content: any;
  status: string;
  blocks: Array<{
    id: string;
    type: string;
    data: any;
    orderIndex: number;
  }>;
  seo: {
    title: string;
    description: string;
    ogImageUrl: string;
  } | null;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  publishedAt: string;
  readingTimeMinutes: number | null;
  content: any;
  tags: Array<{ id: string; name: string; slug: string }>;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

export async function getCatalogProducts(params?: {
  q?: string;
  category?: string;
  page?: number;
  limit?: number;
  sort?: string;
}) {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set("q", params.q);
  if (params?.category) searchParams.set("category", params.category);
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.limit) searchParams.set("limit", String(params.limit));
  if (params?.sort) searchParams.set("sort", params.sort);

  const qs = searchParams.toString();
  return fetchApi<{
    items: CatalogProduct[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>(`/catalog/products${qs ? `?${qs}` : ""}`);
}

export async function getCatalogProduct(slug: string) {
  return fetchApi<ProductDetail>(`/catalog/products/${slug}`);
}

export async function getCatalogProductReviews(productId: string) {
  return fetchApi<ProductReviewsResponse>(`/catalog/products/${encodeURIComponent(productId)}/reviews`);
}

export async function getFeaturedProducts(limit?: number) {
  return fetchApi<CatalogProduct[]>(`/catalog/products/featured?limit=${limit || 8}`);
}

export async function getCatalogTreatments(search?: string, category?: string) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  const qs = params.toString();
  return fetchApi<Treatment[]>(`/catalog/treatments${qs ? `?${qs}` : ""}`);
}

export async function getCatalogTreatment(slug: string) {
  return fetchApi<Treatment & { products: any[] }>(`/catalog/treatments/${slug}`);
}

export async function getCatalogCategories() {
  return fetchApi<Category[]>(`/catalog/categories`);
}

export async function getCmsPage(slug: string) {
  return fetchApi<CmsPage>(`/cms/pages/${slug}`);
}

export async function getCmsMenu(identifier: string) {
  return fetchApi<any>(`/cms/menus/${identifier}`);
}

export async function getBlogPosts(params?: {
  page?: number;
  limit?: number;
  category?: string;
  tag?: string;
}) {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.limit) searchParams.set("limit", String(params.limit));
  if (params?.category) searchParams.set("category", params.category);
  if (params?.tag) searchParams.set("tag", params.tag);
  const qs = searchParams.toString();
  return fetchApi<BlogPost[]>(`/cms/blog/posts${qs ? `?${qs}` : ""}`);
}

export async function getBlogPost(slug: string) {
  return fetchApi<BlogPost & { seo: any }>(`/cms/blog/posts/${slug}`);
}

export async function getBlogCategories() {
  return fetchApi<Category[]>(`/cms/blog/categories`);
}
