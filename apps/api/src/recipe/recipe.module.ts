import { Module } from '@nestjs/common';
import { RecipeService } from './recipe.service.js';
import { MatchingService } from './matching.service.js';
import { RecipeController } from './recipe.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  providers: [RecipeService, MatchingService],
  controllers: [RecipeController],
  exports: [RecipeService, MatchingService],
})
export class RecipeModule {}
