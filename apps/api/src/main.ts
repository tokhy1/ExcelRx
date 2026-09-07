/**
 * Copyright (c) 2026
 * Ghanem Helal Ghanem Ahmed
 * Mohamed Ashraf Abdelmoneam El-tokhy
 * Mohamed Sayed Mohamed El-Sayed
 *
 * Original project code.
 */

// Load environment files FIRST so validateEnv() and ConfigModule both see
// populated process.env. Dotenv fills missing vars only — Docker/Compose
// env vars always take precedence (no override).
import * as path from "node:path";
import * as dotenv from "dotenv";
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env.local") });
dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config({ path: path.resolve(process.cwd(), "../../.env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { validateEnv } from "./config/env.validation";
import { JsonLogger } from "./common/logger/json-logger";

async function bootstrap() {
  // Fail fast at boot if any required env var is missing or too weak.
  // This prevents silent fallbacks to committed dev secrets.
  const env = validateEnv();

  if (process.env.SENTRY_DSN) {
    try {
      // @ts-ignore
      const Sentry = await import("@sentry/node");
      Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.NODE_ENV || "development",
        tracesSampleRate: 1.0,
        beforeSend(event: any) {
          // PII scrubbing: never ship auth material or personal identifiers to Sentry.
          if (event.request) {
            if (event.request.cookies) event.request.cookies = undefined;
            if (event.request.headers) {
              delete (event.request.headers as Record<string, unknown>).authorization;
              delete (event.request.headers as Record<string, unknown>).cookie;
            }
          }
          return event;
        },
      });
    } catch {
      // Sentry initialization skipped
    }
  }

  // NestExpressApplication exposes Express-specific methods (app.set,
  // app.use, app.useBodyParser) that we need for trust-proxy, cookie-parser,
  // and body-size limits.
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.useLogger(new JsonLogger("ExcelRx-API"));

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
  // rawBody is required for Stripe webhook signature verification.
  app.useBodyParser("json", {
    limit: "100kb",
    verify: (req: any, _res: any, buf: Buffer) => {
      req.rawBody = buf;
    },
  });

  // Enable multipart/form-data for file uploads (max 10MB per file)
  app.useBodyParser("urlencoded", { limit: "10mb", extended: true });

  const configuredOrigins = [
    env.FRONTEND_URL,
    env.ADMIN_URL,
    "https://excelrx.co.uk",
    "https://www.excelrx.co.uk",
    "https://admin.excelrx.co.uk",
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()) : []),
  ].filter(Boolean);

  const allowedOriginsSet = new Set(configuredOrigins);

  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      // Check explicit allowlist
      if (allowedOriginsSet.has(origin)) return callback(null, true);

      // Allow any subdomain of excelrx.co.uk in production
      if (/^https:\/\/([a-z0-9-]+\.)*excelrx\.co\.uk$/i.test(origin)) {
        return callback(null, true);
      }

      // Allow localhost and any subdomain of localhost (e.g. admin.localhost)
      // with any port in non-production — supports the admin.localhost dev host.
      if (process.env.NODE_ENV !== "production" && /^https?:\/\/([a-z0-9-]+\.)*localhost(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS origin not allowed: ${origin}`), false);
    },
    credentials: true,
  });

  app.useGlobalFilters(new HttpExceptionFilter());

  const host = process.env.API_HOST || "0.0.0.0";
  await app.listen(4000, host);
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:8080";
  const dbUrl = process.env.DATABASE_URL ?? "(not set)";
  const maskedDb = dbUrl.replace(/\/\/[^@]+@/, "//***:***@");
  console.info(`NestJS API running — public: ${frontendUrl}/api/v1`);
  console.info(`  DATABASE_URL = ${maskedDb}`);

  const stripeWarnings: string[] = [];
  if (!process.env.STRIPE_SECRET_KEY) stripeWarnings.push("STRIPE_SECRET_KEY");
  if (!process.env.STRIPE_WEBHOOK_SECRET) stripeWarnings.push("STRIPE_WEBHOOK_SECRET");
  if (stripeWarnings.length > 0) {
    console.warn(`⚠ Stripe config missing: ${stripeWarnings.join(", ")}. Payments will fail.`);
  }
}

bootstrap();
