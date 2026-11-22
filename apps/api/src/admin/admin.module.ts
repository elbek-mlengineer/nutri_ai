import { Module } from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminController } from './admin.controller.js';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  providers: [AdminService, AdminAuthService, AdminAuthGuard],
  controllers: [AdminController],
  exports: [AdminService, AdminAuthService],
})
export class AdminModule {}
