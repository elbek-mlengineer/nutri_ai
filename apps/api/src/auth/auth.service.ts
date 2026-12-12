import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import * as crypto from 'crypto';
import * as argon2 from 'argon2';
import { OAuth2Client } from 'google-auth-library';
import {
  AuthProvider,
  AuthTokensDto,
  Locale,
  Theme,
  UserDto,
  UserSessionDto,
  UserStatus,
} from '@recipe-finder/contracts';
import {
  SignUpDto,
  SignInDto,
  UpdatePreferencesDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto/index.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Foydalanuvchini email va parol orqali ro'yxatdan o'tkazish (Sign Up)
   * Parol 2 marta takrorlanishi (password va confirmPassword) tekshiriladi
   */
  async signUp(
    dto: SignUpDto,
    ipAddress = '127.0.0.1',
    userAgent = 'Unknown',
  ): Promise<AuthTokensDto> {
    const normalizedEmail = dto.email.toLowerCase().trim();

    // 1. Parol va tasdiqlash paroli mosligini tekshirish
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Kiritilgan parollar bir-biriga mos kelmadi');
    }

    // 2. Email band emasligini tekshirish
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new ConflictException("Ushbu elektron pochta bilan allaqachon ro'yxatdan o'tilgan");
    }

    // 3. Parolni Argon2id bilan shifrlash
    const passwordHash = await argon2.hash(dto.password);

    // 4. Foydalanuvchi ismi
    const displayName = dto.displayName?.trim() || normalizedEmail.split('@')[0];

    // 5. Yangi foydalanuvchi, boshlang'ich sozlamalar va LOCAL identifikator yaratish
    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        displayName,
        status: UserStatus.ACTIVE,
        preferences: {
          create: {
            language: Locale.UZ,
            theme: Theme.SYSTEM,
            historyEnabled: true,
          },
        },
        identities: {
          create: {
            provider: AuthProvider.LOCAL,
            providerUserId: normalizedEmail,
            providerEmail: normalizedEmail,
          },
        },
      },
      include: { preferences: true, identities: true },
    });

    // 6. Sessiya va tokenlarni yaratish
    return this.createSessionAndTokens(user, ipAddress, userAgent);
  }

  /**
   * Foydalanuvchini email va parol orqali tizimga kiritish (Sign In)
   */
  async signIn(
    dto: SignInDto,
    ipAddress = '127.0.0.1',
    userAgent = 'Unknown',
  ): Promise<AuthTokensDto> {
    const normalizedEmail = dto.email.toLowerCase().trim();

    // 1. Foydalanuvchini topish
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { preferences: true, identities: true },
    });

    if (!user) {
      throw new UnauthorizedException("Elektron pochta yoki parol noto'g'ri");
    }

    // 2. Hisob holatini tekshirish
    if (user.status === UserStatus.DEACTIVATED || user.status === UserStatus.DELETED) {
      throw new ForbiddenException('Foydalanuvchi hisobi faol emas yoki o‘chirilgan');
    }

    // 3. Foydalanuvchida parol mavjudligini tekshirish (Google/Telegram orqali kirgan bo'lishi mumkin)
    if (!user.passwordHash) {
      throw new BadRequestException(
        "Ushbu hisob ijtimoiy tarmoq (Google/Telegram) orqali yaratilgan. Iltimos, o'sha xizmat orqali kiring.",
      );
    }

    // 4. Parolni tekshirish
    const isPasswordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException("Elektron pochta yoki parol noto'g'ri");
    }

    // 5. Sessiya va tokenlarni yaratish
    return this.createSessionAndTokens(user, ipAddress, userAgent);
  }

  /**
   * Oddiy foydalanuvchilar uchun parolni tiklash so'rovi (Forgot Password)
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<{ success: boolean; token?: string }> {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Foydalanuvchi mavjudligini oshkor qilmaslik (enumeration protection)
    if (
      !user ||
      !user.passwordHash ||
      user.status === UserStatus.DEACTIVATED ||
      user.status === UserStatus.DELETED
    ) {
      return { success: true };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 daqiqa

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: hashedToken,
        passwordResetExpires: expires,
      },
    });

    if (process.env.NODE_ENV === 'production') {
      return { success: true };
    }

    return { success: true, token: resetToken };
  }

  /**
   * Token orqali yangi parol o'rnatish (Reset Password)
   */
  async resetPassword(dto: ResetPasswordDto): Promise<{ success: boolean }> {
    if (dto.confirmPassword !== undefined && dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Kiritilgan parollar bir-biriga mos kelmadi');
    }

    const hashedToken = crypto.createHash('sha256').update(dto.token.trim()).digest('hex');

    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetToken: hashedToken,
        passwordResetExpires: { gt: new Date() },
      },
    });

    if (!user) {
      throw new BadRequestException("Parolni tiklash tokeni noto'g'ri yoki muddati tugagan");
    }

    if (user.status === UserStatus.DEACTIVATED || user.status === UserStatus.DELETED) {
      throw new ForbiddenException("Foydalanuvchi hisobi faol emas yoki o'chirilgan");
    }

    const passwordHash = await argon2.hash(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordResetToken: null,
          passwordResetExpires: null,
        },
      });

      // Xavfsizlik uchun barcha faol sessiyalarni bekor qilish
      await tx.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return { success: true };
  }

  /**
   * Verify Google ID token cryptographically using Google's OAuth2Client
   */
  protected async verifyGoogleIdToken(idToken: string, clientId: string) {
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: clientId,
    });
    return ticket.getPayload();
  }

  /**
   * Google Sign-In (cryptographic ID token verification; dev mock allowed only outside production)
   */
  async loginWithGoogle(
    idToken: string,
    ipAddress = '127.0.0.1',
    userAgent = 'Unknown',
  ): Promise<AuthTokensDto> {
    if (!idToken || typeof idToken !== 'string') {
      throw new BadRequestException('Google ID token is required');
    }

    const isProduction = process.env.NODE_ENV === 'production';

    let googleUserId: string;
    let email: string | undefined;
    let displayName: string;
    let avatarUrl: string | undefined;

    if (!isProduction && idToken.startsWith('mock-google-token-')) {
      const suffix = idToken.replace('mock-google-token-', '');
      if (!suffix) {
        throw new BadRequestException('Invalid mock Google token');
      }
      googleUserId = `google-${suffix}`;
      email = `user-${suffix}@example.com`;
      displayName = `Google User ${suffix}`;
    } else {
      const googleClientId = process.env.GOOGLE_CLIENT_ID;
      if (!googleClientId || googleClientId === 'mock-google-client-id') {
        throw new UnauthorizedException('Google OAuth is not configured on the server');
      }

      try {
        const payload = await this.verifyGoogleIdToken(idToken, googleClientId);
        if (!payload || !payload.sub) {
          throw new UnauthorizedException('Invalid Google ID token payload');
        }
        if (payload.email && payload.email_verified === false) {
          throw new UnauthorizedException('Google account email is not verified');
        }

        googleUserId = payload.sub;
        email = payload.email;
        displayName = payload.name || payload.email?.split('@')[0] || 'Google User';
        avatarUrl = payload.picture;
      } catch (err) {
        if (err instanceof UnauthorizedException || err instanceof BadRequestException) {
          throw err;
        }
        throw new UnauthorizedException('Invalid or expired Google ID token');
      }
    }

    // Upsert User by AuthIdentity
    const identity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.GOOGLE,
          providerUserId: googleUserId,
        },
      },
      include: { user: { include: { preferences: true, identities: true } } },
    });

    let user: any;
    if (identity) {
      user = identity.user;
      if (user.status === UserStatus.DEACTIVATED || user.status === UserStatus.DELETED) {
        throw new ForbiddenException('Foydalanuvchi hisobi faol emas yoki o‘chirilgan');
      }
    } else {
      // Create user + identity + default preferences
      user = await this.prisma.user.create({
        data: {
          email,
          displayName,
          avatarUrl,
          status: UserStatus.ACTIVE,
          preferences: {
            create: {
              language: Locale.UZ,
              theme: Theme.SYSTEM,
              historyEnabled: true,
            },
          },
          identities: {
            create: {
              provider: AuthProvider.GOOGLE,
              providerUserId: googleUserId,
              providerEmail: email,
            },
          },
        },
        include: { preferences: true, identities: true },
      });
    }

    return this.createSessionAndTokens(user, ipAddress, userAgent);
  }

  /**
   * Telegram Login Widget verification (strict HMAC-SHA256; dev mock forbidden in production)
   */
  async loginWithTelegram(
    telegramData: {
      id: number | string;
      first_name?: string;
      last_name?: string;
      username?: string;
      photo_url?: string;
      auth_date: number;
      hash: string;
    },
    ipAddress = '127.0.0.1',
    userAgent = 'Unknown',
  ): Promise<AuthTokensDto> {
    if (!telegramData || !telegramData.id || !telegramData.hash || !telegramData.auth_date) {
      throw new BadRequestException('Invalid Telegram authentication payload');
    }

    const { id, first_name, last_name, username, photo_url, auth_date, hash } = telegramData;
    const isProduction = process.env.NODE_ENV === 'production';
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const isRealBotToken = Boolean(botToken && botToken !== 'mock-telegram-bot-token');

    // Mock bypass is strictly disallowed in production and whenever a real bot token is configured
    const allowDevMock = !isProduction && !isRealBotToken && hash === 'mock-hash';

    if (!allowDevMock) {
      if (!isRealBotToken || !botToken) {
        throw new UnauthorizedException('Telegram authentication is not configured on the server');
      }

      if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/i.test(hash)) {
        throw new UnauthorizedException('Telegram authentication hash mismatch');
      }

      const secretKey = crypto.createHash('sha256').update(botToken).digest();
      const checkString = Object.keys(telegramData)
        .filter(
          (k) =>
            k !== 'hash' &&
            (telegramData as any)[k] !== undefined &&
            (telegramData as any)[k] !== null,
        )
        .sort()
        .map((k) => `${k}=${(telegramData as any)[k]}`)
        .join('\n');

      const expectedHmac = crypto
        .createHmac('sha256', secretKey)
        .update(checkString)
        .digest('hex');

      const expectedBuf = Buffer.from(expectedHmac, 'hex');
      const receivedBuf = Buffer.from(hash, 'hex');

      if (
        expectedBuf.length !== receivedBuf.length ||
        !crypto.timingSafeEqual(expectedBuf, receivedBuf)
      ) {
        throw new UnauthorizedException('Telegram authentication hash mismatch');
      }

      // Check auth_date is valid and within 24 hours (and not far in the future)
      const authDateSeconds = Number(auth_date);
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (
        !Number.isFinite(authDateSeconds) ||
        nowSeconds - authDateSeconds > 86400 ||
        authDateSeconds - nowSeconds > 300
      ) {
        throw new UnauthorizedException('Telegram authentication expired');
      }
    }

    return this.loginWithVerifiedTelegramUser(
      { id, first_name, last_name, username, photo_url },
      ipAddress,
      userAgent,
    );
  }

  /**
   * Shared Telegram user upsert & session creation (used by both Login Widget and Telegram Bot Deep-Link Auth)
   */
  async loginWithVerifiedTelegramUser(
    telegramUser: {
      id: number | string;
      first_name?: string;
      last_name?: string;
      username?: string;
      photo_url?: string;
    },
    ipAddress = '127.0.0.1',
    userAgent = 'Unknown',
  ): Promise<AuthTokensDto> {
    const { id, first_name, last_name, username, photo_url } = telegramUser;
    const telegramUserId = id.toString();
    const displayName =
      [first_name, last_name].filter(Boolean).join(' ') ||
      (username ? `@${username}` : 'Telegram User');

    const identity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.TELEGRAM,
          providerUserId: telegramUserId,
        },
      },
      include: { user: { include: { preferences: true, identities: true } } },
    });

    let user: any;
    if (identity) {
      user = identity.user;
      if (user.status === UserStatus.DEACTIVATED || user.status === UserStatus.DELETED) {
        throw new ForbiddenException('Foydalanuvchi hisobi faol emas yoki o‘chirilgan');
      }
    } else {
      user = await this.prisma.user.create({
        data: {
          displayName,
          avatarUrl: photo_url,
          status: UserStatus.ACTIVE,
          preferences: {
            create: {
              language: Locale.UZ,
              theme: Theme.SYSTEM,
              historyEnabled: true,
            },
          },
          identities: {
            create: {
              provider: AuthProvider.TELEGRAM,
              providerUserId: telegramUserId,
              providerData: {
                username: username || null,
                firstName: first_name || null,
                lastName: last_name || null,
              },
            },
          },
        },
        include: { preferences: true, identities: true },
      });
    }

    return this.createSessionAndTokens(user, ipAddress, userAgent);
  }

  /**
   * Session creation with refresh token hashing
   */
  private async createSessionAndTokens(
    user: any,
    ipAddress: string,
    userAgent: string,
  ): Promise<AuthTokensDto> {
    const rawRefreshToken = crypto.randomBytes(40).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

    const session = await this.prisma.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash,
        ipAddress,
        userAgent,
        deviceInfo: userAgent.slice(0, 50),
        expiresAt,
      },
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        sessionId: session.id,
        email: user.email,
        displayName: user.displayName,
      },
      {
        secret: process.env.JWT_SECRET || 'dev-insecure-secret-key-at-least-32-chars-long-random-string-2026',
        expiresIn: '15m',
      },
    );

    const userDto: UserDto = {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: user.status as unknown as UserStatus,
      preferences: user.preferences,
      identities: user.identities?.map((i: any) => ({
        id: i.id,
        provider: i.provider as unknown as AuthProvider,
        providerUserId: i.providerUserId,
        providerEmail: i.providerEmail,
      })),
      createdAt: user.createdAt.toISOString(),
    };

    return {
      accessToken,
      refreshToken: `${session.id}:${rawRefreshToken}`,
      user: userDto,
    };
  }

  /**
   * Refresh Token rotation with Replay Protection
   */
  async refreshSession(rawSessionToken: string): Promise<AuthTokensDto> {
    if (!rawSessionToken || typeof rawSessionToken !== 'string') {
      throw new UnauthorizedException('Refresh token is missing');
    }

    const [sessionId, rawToken] = rawSessionToken.split(':');
    if (!sessionId || !rawToken) {
      throw new UnauthorizedException('Invalid refresh token format');
    }

    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
      include: { user: { include: { preferences: true, identities: true } } },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    const incomingHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    // Replay attack detection
    if (session.refreshTokenHash !== incomingHash) {
      // Suspected token compromise! Revoke all sessions for this user immediately!
      await this.prisma.userSession.updateMany({
        where: { userId: session.userId },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Security alert: Token reuse detected. Sessions revoked.');
    }

    // Rotate refresh token
    const newRawRefreshToken = crypto.randomBytes(40).toString('hex');
    const newHash = crypto.createHash('sha256').update(newRawRefreshToken).digest('hex');

    await this.prisma.userSession.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: newHash,
        lastActivityAt: new Date(),
      },
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: session.user.id,
        sessionId: session.id,
        email: session.user.email,
        displayName: session.user.displayName,
      },
      {
        secret: process.env.JWT_SECRET || 'dev-insecure-secret-key-at-least-32-chars-long-random-string-2026',
        expiresIn: '15m',
      },
    );

    const userDto: UserDto = {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.displayName,
      avatarUrl: session.user.avatarUrl,
      status: session.user.status as unknown as UserStatus,
      preferences: session.user.preferences as any,
      identities: session.user.identities?.map((i: any) => ({
        id: i.id,
        provider: i.provider as unknown as AuthProvider,
        providerUserId: i.providerUserId,
        providerEmail: i.providerEmail,
      })),
      createdAt: session.user.createdAt.toISOString(),
    };

    return {
      accessToken,
      refreshToken: `${session.id}:${newRawRefreshToken}`,
      user: userDto,
    };
  }

  async logout(userId: string, sessionId?: string): Promise<{ success: boolean }> {
    if (sessionId) {
      await this.prisma.userSession.updateMany({
        where: { id: sessionId, userId },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.userSession.updateMany({
        where: { userId },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  async getMe(userId: string): Promise<UserDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true, identities: true },
    });

    if (!user) throw new NotFoundException('User not found');

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: user.status as unknown as UserStatus,
      preferences: user.preferences as any,
      identities: user.identities?.map((i) => ({
        id: i.id,
        provider: i.provider as unknown as AuthProvider,
        providerUserId: i.providerUserId,
        providerEmail: i.providerEmail,
      })),
      createdAt: user.createdAt.toISOString(),
    };
  }

  async updatePreferences(userId: string, data: UpdatePreferencesDto): Promise<any> {
    return this.prisma.userPreference.upsert({
      where: { userId },
      update: data,
      create: {
        userId,
        language: data.language || Locale.UZ,
        theme: data.theme || Theme.SYSTEM,
        historyEnabled: data.historyEnabled ?? true,
        notifySuggestions: data.notifySuggestions ?? true,
        notifyReports: data.notifyReports ?? true,
        notifySecurity: data.notifySecurity ?? true,
      },
    });
  }

  async listSessions(userId: string, currentSessionId?: string): Promise<UserSessionDto[]> {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastActivityAt: 'desc' },
    });

    return sessions.map((s) => ({
      id: s.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      deviceInfo: s.deviceInfo,
      lastActivityAt: s.lastActivityAt.toISOString(),
      isCurrent: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string): Promise<{ success: boolean }> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  async revokeAllOtherSessions(userId: string, currentSessionId?: string): Promise<{ success: boolean }> {
    await this.prisma.userSession.updateMany({
      where: {
        userId,
        ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  async linkProvider(
    userId: string,
    provider: AuthProvider,
    providerUserId: string,
    email?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.prisma.authIdentity.findUnique({
      where: { provider_providerUserId: { provider, providerUserId } },
    });

    if (existing) {
      if (existing.userId === userId) {
        return { success: true };
      }
      throw new BadRequestException('This provider account is already linked to another user.');
    }

    await this.prisma.authIdentity.create({
      data: {
        userId,
        provider,
        providerUserId,
        providerEmail: email,
      },
    });

    return { success: true };
  }

  async unlinkProvider(userId: string, provider: AuthProvider): Promise<{ success: boolean }> {
    const identities = await this.prisma.authIdentity.findMany({
      where: { userId },
    });

    if (identities.length <= 1) {
      throw new ForbiddenException('Cannot unlink your sole authentication method.');
    }

    await this.prisma.authIdentity.deleteMany({
      where: { userId, provider },
    });

    return { success: true };
  }

  async deleteAccount(userId: string): Promise<{ success: boolean }> {
    // Permanent deletion of user and cascaded data
    await this.prisma.user.delete({
      where: { id: userId },
    });
    return { success: true };
  }
}
