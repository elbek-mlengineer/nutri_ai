import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { CookingService } from './cooking.service.js';
import { JwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';

@Controller('cooking-sessions')
@UseGuards(JwtAuthGuard)
export class CookingController {
  constructor(private readonly cookingService: CookingService) {}

  @Post()
  async startOrResume(
    @CurrentUser() user: any,
    @Body('recipeId') recipeId: string,
    @Body('servings') servings?: number,
  ) {
    return this.cookingService.startOrResumeSession(user.userId, recipeId, servings);
  }

  @Get('active')
  async getActive(@CurrentUser() user: any) {
    return this.cookingService.getActiveSession(user.userId);
  }

  @Patch(':id/progress')
  async updateProgress(
    @CurrentUser() user: any,
    @Param('id') sessionId: string,
    @Body('currentStep') currentStep: number,
    @Body('completedSteps') completedSteps: number[],
  ) {
    return this.cookingService.updateProgress(user.userId, sessionId, currentStep, completedSteps);
  }

  @Post(':id/timer')
  async syncTimer(
    @CurrentUser() user: any,
    @Param('id') sessionId: string,
    @Body('action') action: 'start' | 'pause' | 'reset' | 'adjust',
    @Body('durationSeconds') durationSeconds?: number,
    @Body('remainingSeconds') remainingSeconds?: number,
  ) {
    return this.cookingService.syncTimer(user.userId, sessionId, action, durationSeconds, remainingSeconds);
  }

  @Post(':id/complete')
  async completeSession(
    @CurrentUser() user: any,
    @Param('id') sessionId: string,
  ) {
    return this.cookingService.completeSession(user.userId, sessionId);
  }

  @Post(':id/cancel')
  async cancelSession(
    @CurrentUser() user: any,
    @Param('id') sessionId: string,
  ) {
    return this.cookingService.cancelSession(user.userId, sessionId);
  }
}
