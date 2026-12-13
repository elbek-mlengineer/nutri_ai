import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IngredientService } from './ingredient.service.js';
import { JwtAuthGuard, OptionalJwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';

@Controller('ingredients')
export class IngredientController {
  constructor(private readonly ingredientService: IngredientService) {}

  @Get()
  async search(
    @Query('q') query?: string,
    @Query('category') categoryId?: string,
  ) {
    return this.ingredientService.searchIngredients(query, categoryId);
  }

  @Get('categories')
  async getCategories() {
    return this.ingredientService.getCategories();
  }

  @Get('popular')
  async getPopularStaples() {
    return this.ingredientService.getPopularStaples();
  }

  @Post('detect-image')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async detectFromImage(
    @UploadedFile()
    file: {
      buffer: Buffer;
      mimetype: string;
      originalname: string;
      size: number;
    },
  ) {
    return this.ingredientService.detectIngredientsFromImage(file);
  }

  @Post('suggestions')
  @UseGuards(OptionalJwtAuthGuard)
  async submitSuggestion(
    @CurrentUser() user: any,
    @Body('suggestedName') suggestedName: string,
    @Body('categoryGuess') categoryGuess?: string,
    @Body('notes') notes?: string,
  ) {
    return this.ingredientService.submitSuggestion(user?.userId, suggestedName, categoryGuess, notes);
  }

  @Get('suggestions/my')
  @UseGuards(JwtAuthGuard)
  async getMySuggestions(@CurrentUser() user: any) {
    return this.ingredientService.getMySuggestions(user.userId);
  }
}
