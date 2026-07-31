// Load environment files FIRST so validateEnv() and ConfigModule both see
// populated process.env. Precedence: .env.local overrides .env. dotenv will
// silently skip missing files, so this works whether or not .env exists.
import * as path from "node:path";
import * as dotenv from "dotenv";
// Try relative to __dirname (dist/main.js is 3 levels deep from root)
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env.local"), override: true });
// Try relative to cwd (just in case)
dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config({ path: path.resolve(process.cwd(), "../../.env.local"), override: true });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), override: true });

import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { validateEnv } from "./config/env.validation";

async function bootstrap() {
  // Fail fast at boot if any required env var is missing or too weak.
  // This prevents silent fallbacks to committed dev secrets.
  const env = validateEnv();

  // NestExpressApplication exposes Express-specific methods (app.set,
  // app.use, app.useBodyParser) that we need for trust-proxy, cookie-parser,
  // and body-size limits.
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.setGlobalPrefix("api/v1");

  // Trust the proxy hop chain so `req.ip` reflects the real client IP behind
  // the dev/load-balancer. Restricted to loopback/link-local/unique-local
  // networks; in production, replace with your LB's IP range to prevent
  // X-Forwarded-For spoofing being used to bypass per-IP rate limits.
  app.set("trust proxy", "loopback, linklocal, uniquelocal");

  // Cookies are used to carry the HttpOnly refresh token and the double-submit
  // CSRF token. No signed-cookie secret needed: refresh tokens are looked up
  // by SHA-256 hash server-side, and CSRF tokens are validated by value match.
  app.use(cookieParser());

  // Security headers (audit fix F11): X-Content-Type-Options, X-Frame-Options,
  // Strict-Transport-Security, Referrer-Policy, X-DNS-Prefetch-Control, etc.
  // contentSecurityPolicy is disabled because the API only serves JSON, not HTML.
  app.use(helmet({ contentSecurityPolicy: false }));

  // Cap request body size — auth only accepts short JSON. Defends against
  // multi-MB passwords/fields being fed into argon2.verify (the raw input is
  // hashed, but capping at 100kb rejects obvious abuse earlier).
  app.useBodyParser("json", { limit: "100kb" });

  app.enableCors({
    origin: [env.FRONTEND_URL, env.ADMIN_URL],
    credentials: true,
  });

  app.useGlobalFilters(new HttpExceptionFilter());

  const host = process.env.API_HOST || "0.0.0.0";
  await app.listen(4000, host);
  console.info("NestJS API running on http://localhost:4000/api/v1");
}

bootstrap();
