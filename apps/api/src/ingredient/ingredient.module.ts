import { Module } from '@nestjs/common';
import { IngredientService } from './ingredient.service.js';
import { IngredientController } from './ingredient.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  providers: [IngredientService],
  controllers: [IngredientController],
  exports: [IngredientService],
})
export class IngredientModule {}
