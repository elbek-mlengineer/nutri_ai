import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { RecipeService } from './recipe.service.js';
import { OptionalJwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';
import { CuisineType, RecipeMatchRequestDto } from '@recipe-finder/contracts';

@Controller('recipes')
export class RecipeController {
  constructor(private readonly recipeService: RecipeService) {}

  @Post('match')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalJwtAuthGuard)
  async matchRecipes(
    @Body() dto: RecipeMatchRequestDto,
    @CurrentUser() user?: any,
  ) {
    return this.recipeService.matchRecipes(dto, user?.userId);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async listPublished(
    @Query('cuisine') cuisine?: CuisineType,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('q') q?: string,
    @CurrentUser() user?: any,
  ) {
    return this.recipeService.listPublished(
      cuisine,
      limit ? Number(limit) : q ? 24 : 12,
      q,
      user?.userId,
      offset ? Math.max(0, Number(offset)) : 0,
    );
  }

  @Get(':slugOrId')
  @UseGuards(OptionalJwtAuthGuard)
  async getBySlugOrId(
    @Param('slugOrId') slugOrId: string,
    @Query('servings') servings?: number,
    @CurrentUser() user?: any,
  ) {
    return this.recipeService.getRecipeBySlugOrId(
      slugOrId,
      servings ? Number(servings) : undefined,
      user?.userId,
    );
  }
}
