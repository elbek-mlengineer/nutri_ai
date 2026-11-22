import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  createParamDecorator,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminRole } from '@recipe-finder/contracts';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Admin token missing');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET || 'dev-insecure-secret-key-at-least-32-chars-long-random-string-2026',
      });

      if (!payload.role || (payload.role !== AdminRole.ADMIN && payload.role !== AdminRole.SUPER_ADMIN)) {
        throw new ForbiddenException('Admin privileges required');
      }

      const admin = await this.prisma.adminUser.findUnique({
        where: { id: payload.sub },
      });

      if (!admin) {
        throw new UnauthorizedException('Admin account not found');
      }

      request.admin = {
        adminId: admin.id,
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role,
      };

      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      throw new UnauthorizedException('Invalid or expired admin session');
    }
  }

  private extractToken(request: any): string | null {
    if (request.headers.authorization) {
      const [type, token] = request.headers.authorization.split(' ');
      if (type === 'Bearer' && token) {
        return token;
      }
    }
    if (request.cookies && request.cookies.admin_token) {
      return request.cookies.admin_token;
    }
    return null;
  }
}

export const CurrentAdmin = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.admin;
  },
);
