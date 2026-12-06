import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AdminAuthService } from './admin-auth.service.js';

describe('AdminAuthService', () => {
  let service: AdminAuthService;
  let mockPrisma: any;
  let mockJwtService: any;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockPrisma = {
      adminUser: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    };
    mockJwtService = {
      signAsync: vi.fn().mockResolvedValue('admin-jwt'),
    };
    service = new AdminAuthService(mockPrisma, mockJwtService);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('forgotPassword', () => {
    it('NODE_ENV=production bo‘lganda parol tiklash tokenini API javobida qaytarmasligi kerak', async () => {
      process.env.NODE_ENV = 'production';
      mockPrisma.adminUser.findUnique.mockResolvedValue({
        id: 'admin-1',
        email: 'admin@recipefinder.uz',
      });
      mockPrisma.adminUser.update.mockResolvedValue({});

      const result = await service.forgotPassword('admin@recipefinder.uz');

      expect(result).toEqual({ success: true });
      expect(result.token).toBeUndefined();
      expect(mockPrisma.adminUser.update).toHaveBeenCalledTimes(1);
    });

    it('NODE_ENV=development bo‘lganda lokal tekshirish uchun token qaytarishi kerak', async () => {
      process.env.NODE_ENV = 'development';
      mockPrisma.adminUser.findUnique.mockResolvedValue({
        id: 'admin-1',
        email: 'admin@recipefinder.uz',
      });
      mockPrisma.adminUser.update.mockResolvedValue({});

      const result = await service.forgotPassword('admin@recipefinder.uz');

      expect(result.success).toBe(true);
      expect(typeof result.token).toBe('string');
      expect(result.token!.length).toBe(64);
    });
  });
});
