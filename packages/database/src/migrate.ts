import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db } from "./client";
import path from "node:path";

async function main() {
  console.log("Starting database migration...");
  try {
    await migrate(db, { migrationsFolder: path.resolve(__dirname, "../drizzle") });
    console.log("Migration completed successfully.");
    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
}

main();
