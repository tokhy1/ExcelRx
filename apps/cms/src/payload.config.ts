import { buildConfig } from "payload/config";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { s3Storage } from "@payloadcms/storage-s3";
import { Pages } from "./collections/Pages";
import { BlogPosts } from "./collections/BlogPosts";
import { BlogCategories } from "./collections/BlogCategories";
import { Media } from "./collections/Media";
import "dotenv/config";

export default buildConfig({
  admin: {
    user: "users",
  },
  collections: [Pages, BlogPosts, BlogCategories, Media],
  editor: lexicalEditor(),
  db: postgresAdapter({
    pool: {
      connectionString:
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@localhost:5432/excelrx",
    }),
  }),
  secret: process.env.PAYLOAD_SECRET || (process.env.NODE_ENV === "production" ? (() => { throw new Error("PAYLOAD_SECRET is required in production"); })() : "dev-payload-secret"),
  typescript: {
    outputFile: "src/payload-types.ts",
  },
  plugins: [
    s3Storage({
      collections: {
        media: {
          prefix: "cms-media",
        },
      },
      bucket: process.env.S3_BUCKET || "excelrx-media",
      config: {
        region: process.env.S3_REGION || "us-east-1",
        endpoint: process.env.S3_ENDPOINT || "http://localhost:9000",
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY || "minioadmin",
          secretAccessKey: process.env.S3_SECRET_KEY || "minioadmin",
        },
        forcePathStyle: true,
      },
    }),
  ],
});