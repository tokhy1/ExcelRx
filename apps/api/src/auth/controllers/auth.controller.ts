import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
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
import { RegistrationService } from "../services/registration.service";
import { SessionService } from "../services/session.service";
import { PasswordService } from "../services/password.service";
import { MfaService } from "../services/mfa.service";
import {
  RegisterSchema,
  LoginSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  VerifyEmailSchema,
  RefreshSchema,
  ChangePasswordSchema,
  MfaEnableSchema,
  MfaDisableSchema,
  MfaLoginVerifySchema,
  MfaRecoverySchema,
  MfaRegenerateSchema,
  UpdateProfileSchema,
} from "@excelrx/types";
import type {
  RegisterDto,
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyEmailDto,
  RefreshDto,
  ChangePasswordDto,
  MfaEnableDto,
  MfaDisableDto,
  MfaLoginVerifyDto,
  MfaRecoveryDto,
  MfaRegenerateDto,
  UpdateProfileDto,
} from "@excelrx/types";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { Public } from "../../common/decorators/public.decorator";
import { RequireAuthOnly } from "../../common/decorators/permissions.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { JwtPayload } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CsrfService } from "../services/csrf.service";

const REFRESH_COOKIE_NAME = "refresh_token";
const SENSITIVE_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly registrationService: RegistrationService,
    private readonly sessionService: SessionService,
    private readonly passwordService: PasswordService,
    private readonly mfaService: MfaService,
    private readonly csrfService: CsrfService,
  ) {}

  @Public()
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  @Throttle(SENSITIVE_THROTTLE)
  async register(
    @Body(new ZodValidationPipe(RegisterSchema)) dto: RegisterDto,
    @Req() req: Request,
  ) {
    return this.registrationService.register(dto, req.ip, req.headers["user-agent"]);
  }

  @Public()
  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async verifyEmail(
    @Body(new ZodValidationPipe(VerifyEmailSchema)) dto: VerifyEmailDto,
    @Req() req: Request,
  ) {
    return this.registrationService.verifyEmail(dto.token, req.ip, req.headers["user-agent"]);
  }

  @Public()
  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async resendVerification(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ForgotPasswordDto,
  ) {
    return this.registrationService.resendVerification(dto.email);
  }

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

    if ("mfaRequired" in result) {
      return result;
    }

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME, result.rememberMe);
    return {
      accessToken: result.accessToken,
      user: result.user,
      sessionId: result.sessionId,
    };
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("mfa/setup")
  @HttpCode(HttpStatus.OK)
  async setupMfa(@CurrentUser() user: JwtPayload) {
    return this.mfaService.setupMfa(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("mfa/enable")
  @HttpCode(HttpStatus.OK)
  async enableMfa(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(MfaEnableSchema)) dto: MfaEnableDto,
  ) {
    return this.mfaService.enableMfa(user.sub, dto.totpCode);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("mfa/disable")
  @HttpCode(HttpStatus.OK)
  async disableMfa(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(MfaDisableSchema)) dto: MfaDisableDto,
  ) {
    return this.mfaService.disableMfa(user.sub, dto.totpCode);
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
    const result = await this.mfaService.mfaLoginVerify(
      dto.mfaToken,
      dto.totpCode,
      req.ip,
      req.headers["user-agent"],
    );

    // Recover the rememberMe preference from the short-lived MFA JWT payload.
    let persistent = false;
    try {
      const payload: any = JSON.parse(
        Buffer.from(dto.mfaToken.split(".")[1]!, "base64url").toString(),
      );
      persistent = Boolean(payload.rememberMe);
    } catch { /* default to false if payload unreadable */ }

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME, persistent);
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
    const result = await this.mfaService.mfaRecoveryLogin(
      dto.mfaToken,
      dto.recoveryCode,
      req.ip,
      req.headers["user-agent"],
    );

    // Recover the rememberMe preference from the short-lived MFA JWT payload.
    let persistent = false;
    try {
      const payload: any = JSON.parse(
        Buffer.from(dto.mfaToken.split(".")[1]!, "base64url").toString(),
      );
      persistent = Boolean(payload.rememberMe);
    } catch { /* default to false if payload unreadable */ }

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME, persistent);
    return {
      accessToken: result.accessToken,
      user: result.user,
      sessionId: result.sessionId,
    };
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("mfa/recovery-codes/regenerate")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async regenerateRecoveryCodes(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(MfaRegenerateSchema)) dto: MfaRegenerateDto,
  ) {
    return this.mfaService.regenerateRecoveryCodes(user.sub, dto.totpCode);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("mfa/recovery-codes/count")
  @SkipThrottle()
  async getRecoveryCodesCount(@CurrentUser() user: JwtPayload) {
    return this.mfaService.getRecoveryCodesCount(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: JwtPayload & { sessId?: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.cookies?.[REFRESH_COOKIE_NAME] && !this.csrfService.validate(req)) {
      throw new BadRequestException("Invalid CSRF token");
    }
    const result = await this.sessionService.logout(user.sub, user.sessId, req.ip, req.headers["user-agent"]);
    res.clearCookie(REFRESH_COOKIE_NAME, COOKIE_CLEAR_OPTIONS);
    return result;
  }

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
    const result = await this.sessionService.logoutAll(user.sub, req.ip, req.headers["user-agent"]);
    res.clearCookie(REFRESH_COOKIE_NAME, COOKIE_CLEAR_OPTIONS);
    return result;
  }

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async refresh(
    @Body(new ZodValidationPipe(RefreshSchema)) dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.cookies?.[REFRESH_COOKIE_NAME] && !this.csrfService.validate(req)) {
      throw new BadRequestException("Invalid CSRF token");
    }

    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] ?? dto.refreshToken;
    const result = await this.sessionService.refresh(rawToken, req.ip, req.headers["user-agent"]);

    setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME);
    return { accessToken: result.accessToken };
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("change-password")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async changePassword(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(ChangePasswordSchema)) dto: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.passwordService.changePassword(user.sub, dto, req.ip, req.headers["user-agent"]);
    if (result.refreshToken) {
      setRefreshCookie(res, result.refreshToken, REFRESH_COOKIE_NAME, false);
    }
    return {
      message: result.message,
      accessToken: result.accessToken,
      user: result.user,
      sessionId: result.sessionId,
    };
  }

  @Public()
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async forgotPassword(
    @Body(new ZodValidationPipe(ForgotPasswordSchema)) dto: ForgotPasswordDto,
    @Req() req: Request,
  ) {
    return this.passwordService.forgotPassword(dto, req.ip, req.headers["user-agent"]);
  }

  @Public()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @Throttle(SENSITIVE_THROTTLE)
  async resetPassword(
    @Body(new ZodValidationPipe(ResetPasswordSchema)) dto: ResetPasswordDto,
    @Req() req: Request,
  ) {
    return this.passwordService.resetPassword(dto, req.ip, req.headers["user-agent"]);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("sessions")
  async listSessions(
    @CurrentUser() user: JwtPayload & { sessId?: string },
  ) {
    return this.sessionService.listSessions(user.sub, user.sessId);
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
    const result = await this.sessionService.revokeSession(
      user.sub,
      sessionId,
      req.ip,
      req.headers["user-agent"],
    );
    if (user.sessId === sessionId) {
      res.clearCookie(REFRESH_COOKIE_NAME, COOKIE_CLEAR_OPTIONS);
    }
    return result;
  }

  @Public()
  @Get("csrf-token")
  @HttpCode(HttpStatus.OK)
  @SkipThrottle()
  getCsrfToken(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.csrfService.issue(req, res);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("me")
  @SkipThrottle()
  async getProfile(@CurrentUser() user: JwtPayload) {
    return this.authService.getProfile(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Patch("me")
  @SkipThrottle()
  async updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.sub, dto);
  }

  // ─── User Addresses ─────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("me/addresses")
  async listAddresses(@CurrentUser() user: JwtPayload) {
    return this.authService.listAddresses(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Post("me/addresses")
  @HttpCode(HttpStatus.CREATED)
  async createAddress(
    @CurrentUser() user: JwtPayload,
    @Body() body: {
      type: "shipping" | "billing";
      addressLine1: string;
      addressLine2?: string;
      city: string;
      county?: string;
      postcode: string;
      country?: string;
      isDefault?: boolean;
    },
  ) {
    return this.authService.createAddress(user.sub, body);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Patch("me/addresses/:id")
  async updateAddress(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: {
      type?: "shipping" | "billing";
      addressLine1?: string;
      addressLine2?: string;
      city?: string;
      county?: string;
      postcode?: string;
      country?: string;
      isDefault?: boolean;
    },
  ) {
    return this.authService.updateAddress(user.sub, id, body);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Patch("me/addresses/:id/default")
  async setDefaultAddress(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ) {
    return this.authService.setDefaultAddress(user.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Delete("me/addresses/:id")
  @HttpCode(HttpStatus.OK)
  async deleteAddress(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    return this.authService.deleteAddress(user.sub, id);
  }

  // ─── Medical History ─────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Get("me/medical-history")
  async getMedicalHistory(@CurrentUser() user: JwtPayload) {
    return this.authService.getMedicalHistory(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @RequireAuthOnly()
  @Patch("me/medical-history")
  async updateMedicalHistory(
    @CurrentUser() user: JwtPayload,
    @Body() body: {
      conditions?: string[];
      allergies?: string[];
      currentMedications?: string[];
    },
  ) {
    return this.authService.updateMedicalHistory(user.sub, body);
  }
}

function setRefreshCookie(
  res: Response,
  rawToken: string,
  cookieName: string,
  persistent = false,
): void {
  const isProd = process.env.NODE_ENV === "production";
  const sameSite = (process.env.COOKIE_SAME_SITE as "strict" | "lax" | "none") || "lax";
  const domain = process.env.COOKIE_DOMAIN || undefined;
  const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;
  res.cookie(cookieName, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite,
    path: "/",
    ...(domain ? { domain } : {}),
    // persistent=true → 15-day Max-Age (survives browser restart)
    // persistent=false → session cookie (no maxAge, cleared on browser close)
    ...(persistent ? { maxAge: FIFTEEN_DAYS_MS } : {}),
  });
}

function getCookieClearOptions() {
  const isProd = process.env.NODE_ENV === "production";
  const sameSite = (process.env.COOKIE_SAME_SITE as "strict" | "lax" | "none") || "lax";
  const domain = process.env.COOKIE_DOMAIN || undefined;
  return {
    httpOnly: true,
    secure: isProd,
    sameSite,
    path: "/",
    ...(domain ? { domain } : {}),
  };
}

const COOKIE_CLEAR_OPTIONS = {
  get httpOnly() { return true; },
  get secure() { return process.env.NODE_ENV === "production"; },
  get sameSite() { return (process.env.COOKIE_SAME_SITE as "strict" | "lax" | "none") || "lax"; },
  get domain() { return process.env.COOKIE_DOMAIN || undefined; },
  path: "/",
};
