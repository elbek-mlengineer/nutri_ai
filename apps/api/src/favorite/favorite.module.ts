import { Module } from '@nestjs/common';
import { FavoriteController } from './favorite.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [FavoriteController],
})
export class FavoriteModule {}
