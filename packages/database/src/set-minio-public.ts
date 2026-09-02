async function main() {
  console.log("Note: S3 bucket policies and folder permissions are managed directly in S3.");
  console.log("Public objects are routed to /public and private objects to /private.");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
