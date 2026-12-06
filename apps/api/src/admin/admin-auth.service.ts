import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { AdminRole, AdminUserDto } from '@recipe-finder/contracts';

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(
    email: string,
    rawPassword: string,
    ipAddress = '127.0.0.1',
  ): Promise<{ accessToken: string; admin: AdminUserDto }> {
    const admin = await this.prisma.adminUser.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!admin) {
      throw new UnauthorizedException('Invalid administrative credentials');
    }

    const valid = await argon2.verify(admin.passwordHash, rawPassword);
    if (!valid) {
      throw new UnauthorizedException('Invalid administrative credentials');
    }

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    // Audit log
    await this.prisma.auditLog.create({
      data: {
        adminUserId: admin.id,
        action: 'ADMIN_LOGIN',
        entityType: 'AdminUser',
        entityId: admin.id,
        ipAddress,
      },
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: admin.id,
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role,
      },
      {
        secret: process.env.JWT_SECRET || 'dev-insecure-secret-key-at-least-32-chars-long-random-string-2026',
        expiresIn: '8h',
      },
    );

    return {
      accessToken,
      admin: {
        id: admin.id,
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role as AdminRole,
        lastLoginAt: admin.lastLoginAt ? admin.lastLoginAt.toISOString() : null,
      },
    };
  }

  async forgotPassword(email: string): Promise<{ success: boolean; token?: string }> {
    const admin = await this.prisma.adminUser.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!admin) {
      // Prevent user enumeration
      return { success: true };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        passwordResetToken: hashedToken,
        passwordResetExpires: expires,
      },
    });

    // Never expose raw reset tokens in API responses in production (must be delivered via email only)
    if (process.env.NODE_ENV === 'production') {
      return { success: true };
    }

    // In development / test environments only, return token for local verification
    return { success: true, token: resetToken };
  }

  async resetPassword(token: string, newPassword: string):Promise<{ success: boolean }> {
    if (!token || !newPassword || newPassword.length < 8) {
      throw new BadRequestException('Valid token and password (min 8 chars) required');
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const admin = await this.prisma.adminUser.findFirst({
      where: {
        passwordResetToken: hashedToken,
        passwordResetExpires: { gt: new Date() },
      },
    });

    if (!admin) {
      throw new BadRequestException('Password reset token is invalid or has expired');
    }

    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        passwordResetToken: null,
        passwordResetExpires: null,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId: admin.id,
        action: 'PASSWORD_RESET_SUCCESS',
        entityType: 'AdminUser',
        entityId: admin.id,
        ipAddress: '127.0.0.1',
      },
    });

    return { success: true };
  }
}
