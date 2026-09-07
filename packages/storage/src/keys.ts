/**
 * Canonical S3 key path generator for ExcelRx media and documents.
 * All public assets live under the `public/` prefix.
 * All sensitive medical/financial documents live under the `private/` prefix.
 */
export const StorageKeys = {
  /**
   * Team portrait photo key (e.g. `public/team/dr-zubair-wani.jpg`)
   */
  teamPhoto(filename: string): string {
    const clean = cleanFilename(filename);
    return `public/team/${clean}`;
  },

  /**
   * Catalog product image key (e.g. `public/products/product-sku.jpg`)
   */
  productImage(filename: string): string {
    const clean = cleanFilename(filename);
    return `public/products/${clean}`;
  },

  /**
   * Blog cover or editorial inline image key (e.g. `public/blogs/images/cover.jpg`)
   */
  blogImage(filename: string): string {
    const clean = cleanFilename(filename);
    return `public/blogs/images/${clean}`;
  },

  /**
   * Company logo key (e.g. `public/logos/Logo 1.svg`)
   */
  logo(filename: string): string {
    const clean = cleanFilename(filename);
    return `public/logos/${clean}`;
  },

  /**
   * Generic public asset key under `public/{folder}/{filename}`
   */
  publicAsset(folder: string, filename: string): string {
    const cleanF = folder.replace(/^\/+/, "").replace(/^public\/+/, "").replace(/\/+$/, "");
    const cleanName = cleanFilename(filename);
    return cleanF ? `public/${cleanF}/${cleanName}` : `public/${cleanName}`;
  },

  /**
   * Private customer order invoice PDF key (e.g. `private/invoices/invoice-ORD-123.pdf`)
   */
  invoicePdf(orderNumberOrId: string): string {
    const clean = cleanFilename(orderNumberOrId).replace(/^invoice-/, "").replace(/\.pdf$/, "");
    return `private/invoices/invoice-${clean}.pdf`;
  },

  /**
   * Private patient prescription PDF key (e.g. `private/prescriptions/rx-UUID.pdf`)
   */
  prescriptionPdf(prescriptionId: string): string {
    const clean = cleanFilename(prescriptionId).replace(/^rx-/, "").replace(/\.pdf$/, "");
    return `private/prescriptions/rx-${clean}.pdf`;
  },

  /**
   * Generic private document key under `private/{folder}/{filename}`
   */
  privateDocument(folder: string, filename: string): string {
    const cleanF = folder.replace(/^\/+/, "").replace(/^private\/+/, "").replace(/\/+$/, "");
    const cleanName = cleanFilename(filename);
    return cleanF ? `private/${cleanF}/${cleanName}` : `private/${cleanName}`;
  },

  /**
   * Strips URLs, hostnames, protocols, and bucket names to extract the canonical S3 object key.
   */
  cleanKey(keyOrUrl?: string | null, bucketName: string = "excelrx-media"): string {
    if (!keyOrUrl) return "";
    const trimmed = keyOrUrl.trim();
    if (!trimmed) return "";

    // If already a relative path/key
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      return trimmed.replace(/^\/+/, "");
    }

    try {
      const u = new URL(trimmed);
      let pathname = u.pathname.replace(/^\/+/, "");
      if (pathname.startsWith(`${bucketName}/`)) {
        pathname = pathname.substring(bucketName.length + 1);
      }
      return pathname;
    } catch (_e) {
      // Fallback regex retaining public/ or private/ if present
      const match = trimmed.match(/(public|private)\/.+$/);
      if (match) return match[0];
      return trimmed.replace(/^.*\/([^/]+\/[^/]+)$/, "$1");
    }
  },

  isPublicKey(keyOrUrl: string): boolean {
    const key = StorageKeys.cleanKey(keyOrUrl);
    return key.startsWith("public/");
  },

  isPrivateKey(keyOrUrl: string): boolean {
    const key = StorageKeys.cleanKey(keyOrUrl);
    return key.startsWith("private/");
  },
};

function cleanFilename(filename: string): string {
  return filename.replace(/^[/\\]+/, "").trim();
}
