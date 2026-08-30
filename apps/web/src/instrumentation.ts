import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || "development",
      tracesSampleRate: 1.0,
      beforeSend(event) {
        // PII scrubbing: never send auth material or personal identifiers to Sentry.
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
  }
}
