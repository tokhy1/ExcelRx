process.env.DATABASE_URL = "postgresql://postgres:postgres@postgres:5432/excelrx";
const dotenv = require("dotenv");
dotenv.config({ path: "/app/.env.local" });
console.log("after dotenv.config:", process.env.DATABASE_URL);
