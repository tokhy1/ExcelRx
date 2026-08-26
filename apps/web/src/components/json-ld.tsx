// Renders a JSON-LD structured-data script. Server component (no "use client"),
// safe to drop anywhere in the tree.
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output is safe here; it is server-rendered constant data.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
