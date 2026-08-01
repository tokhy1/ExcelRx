import { S3Client, PutBucketPolicyCommand } from "@aws-sdk/client-s3";

async function main() {
  const client = new S3Client({
    region: "us-east-1",
    endpoint: "http://localhost:9000",
    credentials: { accessKeyId: "minioadmin", secretAccessKey: "minioadmin" },
    forcePathStyle: true,
  });

  const policy = JSON.stringify({
    Version: "2012-10-17",
    Statement: [{
      Effect: "Allow",
      Principal: "*",
      Action: "s3:GetObject",
      Resource: "arn:aws:s3:::excelrx-media/*",
    }],
  });

  await client.send(new PutBucketPolicyCommand({ Bucket: "excelrx-media", Policy: policy }));
  console.log("MinIO bucket policy set to public read.");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
