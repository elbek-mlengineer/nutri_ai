import { Module } from '@nestjs/common';
import { MyRecipeService } from './my-recipe.service.js';
import { MyRecipeController } from './my-recipe.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  providers: [MyRecipeService],
  controllers: [MyRecipeController],
  exports: [MyRecipeService],
})
export class MyRecipeModule {}
