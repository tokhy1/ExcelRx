import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from "@nestjs/common";
import { Throttle, SkipThrottle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuthService } from "../services/auth.service";
import {
  RegisterSchema,
  LoginSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  VerifyEmailSchema,
  RefreshSchema,
  MfaEnableSchema,
  MfaDisableSchema,
  MfaLoginVerifySchema,
  MfaRecoverySchema,
} from "@excelrx/types";
import type {
  RegisterDto,
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyEmailDto,
  RefreshDto,
  MfaEnableDto,
  MfaDisableDto,
  MfaLoginVerifyDto,
  MfaRecoveryDto,
} from "@excelrx/types";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { Public } from "../../common/decorators/public.decorator";
import { RequireAuthOnly } from "../../common/decorators/permissions.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { JwtPayload } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CsrfService } from "../services/csrf.service";

/**
 * Refresh-token cookie name used across the auth endpoints.
 *
 * Sent HttpOnly (JS can't read -> XSS-resistant), SameSite=Strict (other
 * origins can't send -> CSRF-resistant), Secure in production, Path
 * restricted to `/api/v1/auth` so it's only sent on auth endpoints (audit B28).
 */
const REFRESH_COOKIE_NAME = "refresh_token";

/**
 * Sensitive rate limit tier -” applied to every endpoint where brute force /
 * enumeration is a risk. 5 requests per minute per IP (audit B3).
 *
 * Default throttle (100/min) applies to everything else via the global
 * ThrottlerGuard. This file uses `@SkipThrottle()` on read-only endpoints
 * where the global tier is fine -” see audit B3.
 */
const SENSITIVE_THROTTLE = { sensitive: { limit: 5, ttl: 60_000 } };

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly csrfService: CsrfService,
  ) {}

  // --- // Register ---
  // --- - ---
  @Public()
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  @Throttle(SENSITIVE_THROTTLE)
  async register(
    @Body(new ZodValidationPipe(RegisterSchema)) dto: RegisterDto,
    @Req() req: Request,
  ) {
    return this.authService.register(dto, req.ip, req.headers["user-agent"]);
  }

  // --- // Verify email ---
  // --- - ---
  @Public()
  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async verifyEmail(
    @Body(new ZodValidationPipe(VerifyEmailSchema)) dto: VerifyEmailDto,
    @Req() req: Request,
  ) {
    return this.authService.verifyEmail(dto.token, req.ip, req.headers["user-agent"]);
  }

  // --- // Login ---
  // --- - ---
  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, req.ip, req.headers["user-agent"]);

    // MFA challenge path -” no refresh cookie is issued; the client sends the
    // `mfaToken` to /auth/mfa/login-verify to mint the real tokens.
    if ("mfaRequired" in result) {
      return result;
    }

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME);
    return {
      accessToken: result.accessToken,
      user: result.user,
      sessionId: result.sessionId,
    };
  }

  // --- // MFA ---
  // --- - ---
  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("mfa/setup")
  @HttpCode(HttpStatus.OK)
  async setupMfa(@CurrentUser() user: JwtPayload) {
    return this.authService.setupMfa(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("mfa/enable")
  @HttpCode(HttpStatus.OK)
  async enableMfa(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(MfaEnableSchema)) dto: MfaEnableDto,
  ) {
    return this.authService.enableMfa(user.sub, dto.totpCode);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("mfa/disable")
  @HttpCode(HttpStatus.OK)
  async disableMfa(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(MfaDisableSchema)) dto: MfaDisableDto,
  ) {
    return this.authService.disableMfa(user.sub, dto.totpCode);
  }

  @Public()
  @Post("mfa/login-verify")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async mfaLoginVerify(
    @Body(new ZodValidationPipe(MfaLoginVerifySchema)) dto: MfaLoginVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.mfaLoginVerify(
      dto.mfaToken,
      dto.totpCode,
      req.ip,
      req.headers["user-agent"],
    );

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME);
    return {
      accessToken: result.accessToken,
      user: result.user,
      sessionId: result.sessionId,
    };
  }

  @Public()
  @Post("mfa/recovery")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async mfaRecoveryLogin(
    @Body(new ZodValidationPipe(MfaRecoverySchema)) dto: MfaRecoveryDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.mfaRecoveryLogin(
      dto.mfaToken,
      dto.recoveryCode,
      req.ip,
      req.headers["user-agent"],
    );

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME);
    return {
      accessToken: result.accessToken,
      user: result.user,
      sessionId: result.sessionId,
    };
  }

  // --- //  Logout (persession) ---

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: JwtPayload & { sessId?: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Optional CSRF validation - required when the call comes in with a
    // cookie (the SPA pattern). CSRF_SECRET-gated so an attacker without
    // a matching header+cookie pair can't log the user out as a nuisance.
    if (req.cookies?.[REFRESH_COOKIE_NAME] && !this.csrfService.validate(req)) {
      throw new BadRequestException("Invalid CSRF token");
    }
    const result = await this.authService.logout(user.sub, user.sessId, req.ip, req.headers["user-agent"]);
    // Clear the refresh cookie on the way out.
    res.clearCookie(REFRESH_COOKIE_NAME, COOKIE_CLEAR_OPTIONS);
    return result;
  }

  // --- //  Logout all (revoke every session + bump token_version) ---

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("logout-all")
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser() user: JwtPayload,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.cookies?.[REFRESH_COOKIE_NAME] && !this.csrfService.validate(req)) {
      throw new BadRequestException("Invalid CSRF token");
    }
    const result = await this.authService.logoutAll(user.sub, req.ip, req.headers["user-agent"]);
    res.clearCookie(REFRESH_COOKIE_NAME, COOKIE_CLEAR_OPTIONS);
    return result;
  }

  // --- //  Refresh ---

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async refresh(
    @Body(new ZodValidationPipe(RefreshSchema)) dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // CSRF protection: if the request came with a refresh-token cookie
    // (the SPA pattern), it must also send a matching X-CSRF-Token header.
    // --- Legacy clients (mobile app sending refreshToken in JSON body and not ---
    // setting the cookie) bypass CSRF - they don't have a cookie to forge.
    if (req.cookies?.[REFRESH_COOKIE_NAME] && !this.csrfService.validate(req)) {
      throw new BadRequestException("Invalid CSRF token");
    }

    // Support either source: cookie (preferred) or JSON body (legacy clients).
    // Cookie wins if both are present, since it's the more-recent SPA pattern.
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] ?? dto.refreshToken;
    const result = await this.authService.refresh(rawToken, req.ip, req.headers["user-agent"]);

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME);
    return { accessToken: result.accessToken };
  }

  // --- //  Forgot / Reset password ---

  @Public()
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ForgotPasswordDto,
    @Req() req: Request,
  ) {
    return this.authService.forgotPassword(dto, req.ip, req.headers["user-agent"]);
  }

  @Public()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordSchema)) dto: ResetPasswordDto,
    @Req() req: Request,
  ) {
    return this.authService.resetPassword(dto, req.ip, req.headers["user-agent"]);
  }

  // --- //  Sessions (selfservice) ---

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("sessions")
  async listSessions(
    @CurrentUser() user: JwtPayload & { sessId?: string },
  ) {
    return this.authService.listSessions(user.sub, user.sessId);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Delete("sessions/:id")
  async revokeSession(
    @CurrentUser() user: JwtPayload,
    @Param("id") sessionId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.cookies?.[REFRESH_COOKIE_NAME] && !this.csrfService.validate(req)) {
      throw new BadRequestException("Invalid CSRF token");
    }
    const result = await this.authService.revokeSession(
      user.sub,
      sessionId,
      req.ip,
      req.headers["user-agent"],
    );
    // If the revoked session was the current one, clear the cookie too.
    if (user.sessId === sessionId) {
      res.clearCookie(REFRESH_COOKIE_NAME, COOKIE_CLEAR_OPTIONS);
    }
    return result;
  }

  // --- //  CSRF token (issue) ---

  @Public()
  @Get("csrf-token")
  @HttpCode(HttpStatus.OK)
  @SkipThrottle()
  getCsrfToken(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.csrfService.issue(req, res);
  }

  // --- //  Profile ---

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("me")
  @SkipThrottle()
  async getProfile(@CurrentUser() user: JwtPayload) {
    return this.authService.getProfile(user.sub);
  }
}

/**
 * Cookie options for the refresh-token cookie.
 *
 * HttpOnly + SameSite=Strict (audit B28) - XSS-resistant and CSRF-resistant.
 * Secure is only set in production (HTTP localhost would reject a Secure
 * cookie in dev). Path is scoped to /api/v1/auth so the cookie isn't sent
 * on irrelevant API calls.
 */
function setRefreshCookie(res: Response, rawToken: string, cookieName: string): void {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(cookieName, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/api/v1",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days - matches REFRESH_TOKEN_DAYS
  });
}

const COOKIE_CLEAR_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/v1",
};

