export default function CmsDeferredPage() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "48px", maxWidth: "720px" }}>
      <h1 style={{ fontSize: "28px", marginBottom: "12px" }}>ExcelRx CMS</h1>
      <p style={{ lineHeight: 1.6 }}>
        Payload CMS is present in this workspace but deferred. Production content management is currently served by
        the custom Drizzle-backed CMS in the API and admin app.
      </p>
    </main>
  );
}
