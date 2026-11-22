import { Module } from '@nestjs/common';
import { CookingService } from './cooking.service.js';
import { CookingController } from './cooking.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  providers: [CookingService],
  controllers: [CookingController],
  exports: [CookingService],
})
export class CookingModule {}
