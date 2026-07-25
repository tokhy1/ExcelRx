import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/excelrx";

const client = postgres(connectionString, {
  max: 10,
  prepare: false,
  onnotice: (notice) => {
    if (process.env.NODE_ENV !== "production") {
      console.info("[postgres]", notice);
    }
  },
});

export const db = drizzle(client, { schema, logger: process.env.NODE_ENV !== "production" });

export { schema };
export type Database = typeof db;
