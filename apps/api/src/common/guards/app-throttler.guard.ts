import { Injectable } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";

/**
 * Throttle tracker that keys sensitive/auth endpoints by the real client IP
 * combined with the account identifier (email/username) from the request body.
 *
 * The default ThrottlerGuard keys only by req.ip. In this deployment the API
 * sits behind the Next web container (and, in production, a load balancer), so
 * every browser request arrives from the SAME proxy IP. A purely per-IP limit
 * therefore collapsed ALL users into a single bucket and legitimately concurrent
 * logins (e.g. several role accounts open in dev, or users behind one NAT/LB)
 * were throttled with ThrottlerException.
 *
 * Keying by ip:account separates distinct users even when they share a proxy or
 * NAT IP, while a single account is still capped (brute-force protection stays
 * intact). The real client IP is taken from X-Forwarded-For (set by the trusted
 * proxy) and falls back to req.ip.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, any>): Promise<string> {
    const xff = req?.headers?.["x-forwarded-for"];
    let ip = (req?.ip as string | undefined) ?? "unknown";
    if (typeof xff === "string" && xff.length > 0) {
      const firstHop = xff.split(",")[0];
      if (firstHop) ip = firstHop.trim();
    }

    // Authenticated request: bucket per user, never by the shared proxy IP.
    // Without this, every user behind the same proxy/LB/NAT collapsed into one
    // bucket and legitimate concurrent traffic tripped ThrottlerException.
    const user = req?.user as { sub?: string } | undefined;
    if (user?.sub) {
      return `user:${user.sub}`;
    }

    // Anonymous/auth request: bucket by the account identifier (email/username)
    // for brute-force protection, falling back to the real client IP.
    const body = (req?.body ?? {}) as Record<string, unknown>;
    const ident =
      (typeof body.email === "string" && body.email) ||
      (typeof body.username === "string" && body.username) ||
      (typeof body.identifier === "string" && body.identifier) ||
      "";

    return ident ? `${ip}:${ident}` : `ip:${ip}`;
  }
}
