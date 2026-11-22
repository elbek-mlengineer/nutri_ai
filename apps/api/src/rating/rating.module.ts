import { Module } from '@nestjs/common';
import { RatingController } from './rating.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [RatingController],
})
export class RatingModule {}
