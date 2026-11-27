import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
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
});
