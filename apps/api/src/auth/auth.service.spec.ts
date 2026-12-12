import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { UserStatus } from '@recipe-finder/contracts';

describe('AuthService (Email & Password Sign-Up / Sign-In)', () => {
  let authService: AuthService;
  let mockPrisma: any;
  let mockJwtService: any;

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      authIdentity: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      userSession: {
        create: vi.fn().mockResolvedValue({ id: 'mock-session-id' }),
      },
    };

    mockJwtService = {
      signAsync: vi.fn().mockResolvedValue('mock-jwt-access-token'),
      decode: vi.fn(),
    };

    authService = new AuthService(mockPrisma, mockJwtService);
  });

  describe('signUp', () => {
    it('parollar bir-biriga mos kelmasa BadRequestException tashlashi kerak', async () => {
      await expect(
        authService.signUp({
          email: 'test@example.com',
          password: 'Password123!',
          confirmPassword: 'DifferentPassword123!',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('email allaqachon mavjud bo‘lsa ConflictException tashlashi kerak', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing-user-id' });

      await expect(
        authService.signUp({
          email: 'existing@example.com',
          password: 'Password123!',
          confirmPassword: 'Password123!',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('barcha ma‘lumotlar to‘g‘ri bo‘lsa, yangi user yaratib, tokenlarni qaytarishi kerak', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      mockPrisma.user.create.mockImplementation(async ({ data }: any) => {
        return {
          id: 'new-user-123',
          email: data.email,
          displayName: data.displayName,
          passwordHash: data.passwordHash,
          avatarUrl: null,
          status: UserStatus.ACTIVE,
          createdAt: new Date(),
          preferences: { language: 'UZ', theme: 'SYSTEM', historyEnabled: true },
          identities: [],
        };
      });

      const result = await authService.signUp({
        email: 'test@example.com',
        displayName: 'Test Foydalanuvchi',
        password: 'SecurePassword123!',
        confirmPassword: 'SecurePassword123!',
      });

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe('test@example.com');
      expect(result.user.displayName).toBe('Test Foydalanuvchi');

      // Parol argon2 orqali to‘g‘ri shifrlanganligini tekshirish
      const createdCall = mockPrisma.user.create.mock.calls[0][0];
      const isValid = await argon2.verify(createdCall.data.passwordHash, 'SecurePassword123!');
      expect(isValid).toBe(true);
    });
  });

  describe('signIn', () => {
    it('foydalanuvchi topilmasa UnauthorizedException tashlashi kerak', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.signIn({
          email: 'notfound@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('foydalanuvchida passwordHash bo‘lmasa (ijtimoiy tarmoq orqali kirgan) BadRequestException tashlashi kerak', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-google-only',
        email: 'googleuser@example.com',
        passwordHash: null,
        status: UserStatus.ACTIVE,
      });

      await expect(
        authService.signIn({
          email: 'googleuser@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('parol noto‘g‘ri kiritilsa UnauthorizedException tashlashi kerak', async () => {
      const passwordHash = await argon2.hash('CorrectPassword123!');
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        passwordHash,
        status: UserStatus.ACTIVE,
        preferences: null,
        identities: [],
        createdAt: new Date(),
      });

      await expect(
        authService.signIn({
          email: 'user@example.com',
          password: 'WrongPassword999!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('parol to‘g‘ri bo‘lsa muvaffaqiyatli kirish va tokenlar berilishi kerak', async () => {
      const passwordHash = await argon2.hash('CorrectPassword123!');
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        displayName: 'User Bir',
        passwordHash,
        status: UserStatus.ACTIVE,
        preferences: { language: 'UZ', theme: 'SYSTEM', historyEnabled: true },
        identities: [],
        createdAt: new Date(),
      });

      const result = await authService.signIn({
        email: 'user@example.com',
        password: 'CorrectPassword123!',
      });

      expect(result.accessToken).toBe('mock-jwt-access-token');
      expect(result.user.email).toBe('user@example.com');
      expect(result.user.displayName).toBe('User Bir');
    });
  });

  describe('Google & Telegram security verification', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...originalEnv };
      vi.restoreAllMocks();
    });

    it('production muhitda mock-google-token ni rad etishi kerak', async () => {
      process.env.NODE_ENV = 'production';
      process.env.GOOGLE_CLIENT_ID = 'real-google-client-id.apps.googleusercontent.com';

      await expect(
        authService.loginWithGoogle('mock-google-token-attacker'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('imzosiz / soxta JWT Google tokenini decode qilib kiritib yubormasligi kerak', async () => {
      process.env.NODE_ENV = 'development';
      process.env.GOOGLE_CLIENT_ID = 'real-google-client-id.apps.googleusercontent.com';

      // Fake unsigned JWT-like token that jwtService.decode would parse
      const fakeJwt = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiJmYWtlLTEyMyIsImVtYWlsIjoiZXZpbEBleGFtcGxlLmNvbSJ9.';
      await expect(authService.loginWithGoogle(fakeJwt)).rejects.toThrow(UnauthorizedException);
      expect(mockJwtService.decode).not.toHaveBeenCalled();
    });

    it('verifyGoogleIdToken tasdiqlagan Google payload bilan muvaffaqiyatli kirishi kerak', async () => {
      process.env.NODE_ENV = 'production';
      process.env.GOOGLE_CLIENT_ID = 'real-google-client-id.apps.googleusercontent.com';

      vi.spyOn(authService as any, 'verifyGoogleIdToken').mockResolvedValue({
        sub: 'google-verified-sub-1',
        email: 'verified@gmail.com',
        email_verified: true,
        name: 'Verified User',
        picture: 'https://example.com/avatar.png',
      });

      mockPrisma.authIdentity.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-g1',
        email: 'verified@gmail.com',
        displayName: 'Verified User',
        avatarUrl: 'https://example.com/avatar.png',
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        preferences: { language: 'UZ', theme: 'SYSTEM', historyEnabled: true },
        identities: [],
      });

      const res = await authService.loginWithGoogle('valid.signed.google.id.token');
      expect(res.accessToken).toBe('mock-jwt-access-token');
      expect(res.user.email).toBe('verified@gmail.com');
    });

    it('avval Email + parol bilan ochilgan hisobga bir xil Google emaili bilan kirilganda avtomatik ulanishi kerak', async () => {
      process.env.NODE_ENV = 'production';
      process.env.GOOGLE_CLIENT_ID = 'web-client.apps.googleusercontent.com';
      process.env.GOOGLE_ANDROID_CLIENT_ID = 'android-client.apps.googleusercontent.com';

      const verifySpy = vi.spyOn(authService as any, 'verifyGoogleIdToken').mockResolvedValue({
        sub: 'google-sub-linked-1',
        email: 'Ali@Gmail.com',
        email_verified: true,
        name: 'Ali Valiyev',
        picture: 'https://example.com/ali.png',
      });

      const existingUser = {
        id: 'existing-email-user-1',
        email: 'ali@gmail.com',
        displayName: 'Ali Valiyev',
        avatarUrl: null,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        preferences: { language: 'UZ', theme: 'SYSTEM', historyEnabled: true },
        identities: [],
      };

      mockPrisma.authIdentity.findUnique.mockResolvedValue(null);
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      mockPrisma.authIdentity.create.mockResolvedValue({ id: 'id-google-1' });
      mockPrisma.user.update.mockResolvedValue({
        ...existingUser,
        avatarUrl: 'https://example.com/ali.png',
      });

      const res = await authService.loginWithGoogle('valid.google.token');

      expect(verifySpy).toHaveBeenCalledWith('valid.google.token', [
        'web-client.apps.googleusercontent.com',
        'android-client.apps.googleusercontent.com',
      ]);
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockPrisma.authIdentity.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'existing-email-user-1',
          providerUserId: 'google-sub-linked-1',
          providerEmail: 'ali@gmail.com',
        }),
      });
      expect(res.user.id).toBe('existing-email-user-1');
      expect(res.user.avatarUrl).toBe('https://example.com/ali.png');
    });

    it('getGoogleAuthStatus() sozlangan va sozlanmagan holatlarni to‘g‘ri qaytarishi kerak', () => {
      process.env.GOOGLE_CLIENT_ID = 'mock-google-client-id';
      delete process.env.VITE_GOOGLE_CLIENT_ID;
      expect(authService.getGoogleAuthStatus()).toEqual({ configured: false, clientId: null });

      process.env.GOOGLE_CLIENT_ID = 'real-web-id.apps.googleusercontent.com';
      expect(authService.getGoogleAuthStatus()).toEqual({
        configured: true,
        clientId: 'real-web-id.apps.googleusercontent.com',
      });
    });

    it('production muhitda Telegram mock-hash orqali HMAC chetlab o‘tilishiga yo‘l qo‘ymasligi kerak', async () => {
      process.env.NODE_ENV = 'production';
      process.env.TELEGRAM_BOT_TOKEN = '123456:REAL_BOT_TOKEN';

      await expect(
        authService.loginWithTelegram({
          id: 99999,
          first_name: 'Attacker',
          auth_date: Math.floor(Date.now() / 1000),
          hash: 'mock-hash',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('haqiqiy TELEGRAM_BOT_TOKEN sozlanganda dev muhitda ham mock-hash ni rad etishi kerak', async () => {
      process.env.NODE_ENV = 'development';
      process.env.TELEGRAM_BOT_TOKEN = '123456:REAL_BOT_TOKEN';

      await expect(
        authService.loginWithTelegram({
          id: 99999,
          first_name: 'Attacker',
          auth_date: Math.floor(Date.now() / 1000),
          hash: 'mock-hash',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('to‘g‘ri HMAC-SHA256 hash va yangi auth_date bilan Telegram login ishlashi kerak', async () => {
      process.env.NODE_ENV = 'production';
      const botToken = '123456:REAL_BOT_TOKEN';
      process.env.TELEGRAM_BOT_TOKEN = botToken;

      const auth_date = Math.floor(Date.now() / 1000);
      const data: any = {
        id: 777123,
        first_name: 'Ali',
        username: 'ali_uz',
        auth_date,
      };
      const checkString = Object.keys(data)
        .sort()
        .map((k) => `${k}=${data[k]}`)
        .join('\n');
      const secretKey = crypto.createHash('sha256').update(botToken).digest();
      const validHash = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex');

      mockPrisma.authIdentity.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-tg-1',
        email: null,
        displayName: 'Ali',
        avatarUrl: null,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        preferences: { language: 'UZ', theme: 'SYSTEM', historyEnabled: true },
        identities: [],
      });

      const res = await authService.loginWithTelegram({ ...data, hash: validHash });
      expect(res.accessToken).toBe('mock-jwt-access-token');
      expect(res.user.displayName).toBe('Ali');
    });

    it('refreshSession bo‘sh token kelganda UnauthorizedException tashlashi kerak', async () => {
      await expect(authService.refreshSession(undefined as any)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
