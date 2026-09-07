import HomePage from "./home-page";
import { getBlogPosts, getCatalogTreatments } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [posts, treatments] = await Promise.all([
    getBlogPosts({ limit: 3 }).catch(() => []),
    getCatalogTreatments().catch(() => []),
  ]);

  return <HomePage posts={posts} treatments={treatments} />;
}
