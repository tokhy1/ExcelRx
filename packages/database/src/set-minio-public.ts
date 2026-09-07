import { StorageService } from "@excelrx/storage";

async function main() {
  console.log("[minio-policy] Initializing public bucket read policy for /public prefix...");
  const storageService = new StorageService();
  await storageService.ensureBucket();
  await storageService.ensurePublicReadPolicy();
  console.log(`[minio-policy] Successfully ensured public read policy on bucket: ${storageService.getBucket()}`);
  process.exit(0);
}

main().catch((e) => {
  console.error("[minio-policy] Failed to set public policy:", e);
  process.exit(1);
});
