import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { v4 as uuidv4 } from "uuid";
import { db } from "@excelrx/database";
import {
  users,
  sessions,
  refreshTokens,
  emailVerifications,
  passwordResets,
  userRoles,
  roles,
} from "@excelrx/database";
import { eq, and, gt, isNull, sql } from "drizzle-orm";
import { EmailService } from "../email/email.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";

const ACCESS_TOKEN_EXPIRY = "15m";
const REFRESH_TOKEN_DAYS = 7;
const EMAIL_VERIFICATION_HOURS = 24;
const PASSWORD_RESET_HOURS = 1;

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
  ) {}

  async register(dto: RegisterDto, _ip?: string, _userAgent?: string) {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, dto.email.toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException("An account with this email already exists");
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const [user] = await db
      .insert(users)
      .values({
        email: dto.email.toLowerCase(),
        passwordHash,
        firstName: dto.firstName || null,
        lastName: dto.lastName || null,
        phone: dto.phone || null,
        dateOfBirth: dto.dateOfBirth || null,
        emailVerified: false,
        status: "active",
      })
      .returning();

    if (!user) {
      throw new BadRequestException("Failed to create user");
    }

    const defaultRole = await db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.name, "User"))
      .limit(1);

    const defaultRoleRow = defaultRole[0];
    if (defaultRoleRow) {
      await db.insert(userRoles).values({
        userId: user.id,
        roleId: defaultRoleRow.id,
      });
    }

    const verificationToken = uuidv4();
    const verificationTokenHash = await argon2.hash(verificationToken);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + EMAIL_VERIFICATION_HOURS);

    await db.insert(emailVerifications).values({
      userId: user.id,
      tokenHash: verificationTokenHash,
      expiresAt,
    });

    await this.emailService.sendVerificationEmail(
      user.email,
      verificationToken,
      user.firstName,
    );

    return {
      message: "Account created. Please check your email to verify your account.",
      userId: user.id,
      email: user.email,
      verificationTokenSent: true,
    };
  }

  async verifyEmail(token: string) {
    const allPending = await db
      .select()
      .from(emailVerifications)
      .where(
        and(
          isNull(emailVerifications.verifiedAt),
          gt(emailVerifications.expiresAt, new Date()),
        ),
      )
      .orderBy(sql`${emailVerifications.createdAt} DESC`);

    let matchedVerification: (typeof allPending)[number] | null = null;
    for (const v of allPending) {
      const valid = await argon2.verify(v.tokenHash, token);
      if (valid) {
        matchedVerification = v;
        break;
      }
    }

    if (!matchedVerification) {
      throw new BadRequestException(
        "Invalid or expired verification token",
      );
    }

    await db
      .update(emailVerifications)
      .set({ verifiedAt: new Date() })
      .where(eq(emailVerifications.id, matchedVerification.id));

    await db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(eq(users.id, matchedVerification.userId));

    return { message: "Email verified successfully" };
  }

  async login(dto: LoginDto, ip?: string, userAgent?: string) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, dto.email.toLowerCase()))
      .limit(1);

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.status !== "active") {
      throw new UnauthorizedException("Account is not active");
    }

    const validPassword = await argon2.verify(user.passwordHash, dto.password);
    if (!validPassword) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const userRolesList = await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id));

    const roleNames = userRolesList.map((r) => r.name);

    const sessionToken = uuidv4();
    const sessionExpiresAt = new Date();
    sessionExpiresAt.setDate(sessionExpiresAt.getDate() + REFRESH_TOKEN_DAYS);

    const [session] = await db
      .insert(sessions)
      .values({
        userId: user.id,
        token: sessionToken,
        expiresAt: sessionExpiresAt,
        ipAddress: ip || null,
        userAgent: userAgent || null,
      })
      .returning();

    const familyId = uuidv4();
    const refreshTokenValue = uuidv4();
    const refreshTokenHash = await argon2.hash(refreshTokenValue);
    const refreshExpiresAt = new Date();
    refreshExpiresAt.setDate(refreshExpiresAt.getDate() + REFRESH_TOKEN_DAYS);

    await db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: refreshTokenHash,
      familyId,
      expiresAt: refreshExpiresAt,
    });

    const accessToken = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        roles: roleNames,
        tokenVersion: user.tokenVersion,
      },
      { expiresIn: ACCESS_TOKEN_EXPIRY },
    );

    return {
      accessToken,
      refreshToken: refreshTokenValue,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles: roleNames,
        emailVerified: user.emailVerified,
      },
      sessionId: session?.id,
    };
  }

  async refresh(refreshTokenValue: string, _ip?: string, _userAgent?: string) {
    const allRefreshTokens = await db
      .select()
      .from(refreshTokens)
      .where(
        and(
          isNull(refreshTokens.revokedAt),
          gt(refreshTokens.expiresAt, new Date()),
        ),
      );

    let matchedToken: (typeof allRefreshTokens)[number] | null = null;
    for (const rt of allRefreshTokens) {
      const valid = await argon2.verify(rt.tokenHash, refreshTokenValue);
      if (valid) {
        matchedToken = rt;
        break;
      }
    }

    if (!matchedToken) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, matchedToken.userId))
      .limit(1);

    if (!user || user.status !== "active") {
      throw new UnauthorizedException("Account is not active");
    }

    const userRolesList = await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id));

    const roleNames = userRolesList.map((r) => r.name);

    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.id, matchedToken.id));

    const newRefreshTokenValue = uuidv4();
    const newRefreshTokenHash = await argon2.hash(newRefreshTokenValue);
    const newRefreshExpiresAt = new Date();
    newRefreshExpiresAt.setDate(
      newRefreshExpiresAt.getDate() + REFRESH_TOKEN_DAYS,
    );

    await db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: newRefreshTokenHash,
      familyId: matchedToken.familyId,
      expiresAt: newRefreshExpiresAt,
    });

    const accessToken = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        roles: roleNames,
        tokenVersion: user.tokenVersion,
      },
      { expiresIn: ACCESS_TOKEN_EXPIRY },
    );

    return {
      accessToken,
      refreshToken: newRefreshTokenValue,
    };
  }

  async logout(userId: string, sessionId?: string) {
    if (sessionId) {
      await db
        .delete(sessions)
        .where(
          and(eq(sessions.id, sessionId), eq(sessions.userId, userId)),
        );
    } else {
      await db.delete(sessions).where(eq(sessions.userId, userId));
    }

    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.userId, userId));

    await db
      .update(users)
      .set({ tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
      .where(eq(users.id, userId));

    return { message: "Logged out successfully" };
  }

  async forgotPassword(dto: { email: string }) {
    const [user] = await db
      .select({ id: users.id, email: users.email, firstName: users.firstName })
      .from(users)
      .where(eq(users.email, dto.email.toLowerCase()))
      .limit(1);

    if (!user) {
      return {
        message:
          "If an account with that email exists, a password reset link has been sent.",
      };
    }

    await db
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResets.userId, user.id),
          isNull(passwordResets.usedAt),
        ),
      );

    const resetToken = uuidv4();
    const resetTokenHash = await argon2.hash(resetToken);
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + PASSWORD_RESET_HOURS);

    await db.insert(passwordResets).values({
      userId: user.id,
      tokenHash: resetTokenHash,
      expiresAt,
    });

    await this.emailService.sendPasswordResetEmail(
      user.email,
      resetToken,
      user.firstName,
    );

    return {
      message:
        "If an account with that email exists, a password reset link has been sent.",
    };
  }

  async resetPassword(dto: { token: string; password: string }) {
    const allResets = await db
      .select()
      .from(passwordResets)
      .where(
        and(
          isNull(passwordResets.usedAt),
          gt(passwordResets.expiresAt, new Date()),
        ),
      )
      .orderBy(sql`${passwordResets.createdAt} DESC`);

    let matchedReset: (typeof allResets)[number] | null = null;
    for (const r of allResets) {
      const valid = await argon2.verify(r.tokenHash, dto.token);
      if (valid) {
        matchedReset = r;
        break;
      }
    }

    if (!matchedReset) {
      throw new BadRequestException("Invalid or expired reset token");
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await db
      .update(users)
      .set({ passwordHash, tokenVersion: sql`${users.tokenVersion} + 1`, updatedAt: new Date() })
      .where(eq(users.id, matchedReset.userId));

    await db
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(eq(passwordResets.id, matchedReset.id));

    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.userId, matchedReset.userId));

    await db
      .delete(sessions)
      .where(eq(sessions.userId, matchedReset.userId));

    return { message: "Password reset successfully. Please login with your new password." };
  }

  async getProfile(userId: string) {
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        phone: users.phone,
        dateOfBirth: users.dateOfBirth,
        emailVerified: users.emailVerified,
        mfaEnabled: users.mfaEnabled,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new NotFoundException("User not found");
    }

    const userRolesList = await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId));

    return {
      ...user,
      roles: userRolesList.map((r) => r.name),
    };
  }
}
