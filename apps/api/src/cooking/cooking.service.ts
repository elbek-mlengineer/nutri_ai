import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CookingSessionDto, CookingSessionStatus } from '@recipe-finder/contracts';

@Injectable()
export class CookingService {
  constructor(private readonly prisma: PrismaService) {}

  async startOrResumeSession(
    userId: string,
    recipeId: string,
    servings = 4,
  ): Promise<CookingSessionDto> {
    const recipe = await this.prisma.publicRecipe.findUnique({
      where: { id: recipeId },
    });
    if (!recipe) {
      throw new NotFoundException('Recipe not found');
    }

    // Check for an existing active session
    let session = await this.prisma.cookingSession.findFirst({
      where: {
        userId,
        recipeId,
        status: CookingSessionStatus.ACTIVE,
      },
    });

    if (session) {
      // Resume existing active session
      if (servings && servings !== session.servings) {
        session = await this.prisma.cookingSession.update({
          where: { id: session.id },
          data: { servings, lastActivityAt: new Date() },
        });
      }
    } else {
      // Cancel any other active sessions if single-active rule applies or start fresh
      session = await this.prisma.cookingSession.create({
        data: {
          userId,
          recipeId,
          servings: servings || recipe.baseServings,
          currentStep: 1,
          completedSteps: [],
          status: CookingSessionStatus.ACTIVE,
        },
      });
    }

    return this.mapToDto(session, recipe);
  }

  async getActiveSession(userId: string): Promise<CookingSessionDto | null> {
    const session = await this.prisma.cookingSession.findFirst({
      where: {
        userId,
        status: CookingSessionStatus.ACTIVE,
      },
      include: { recipe: true },
      orderBy: { lastActivityAt: 'desc' },
    });

    if (!session) return null;
    return this.mapToDto(session, session.recipe);
  }

  async updateProgress(
    userId: string,
    sessionId: string,
    currentStep: number,
    completedSteps: number[],
  ): Promise<CookingSessionDto> {
    const session = await this.prisma.cookingSession.findUnique({
      where: { id: sessionId },
      include: { recipe: true },
    });

    if (!session) throw new NotFoundException('Cooking session not found');
    if (session.userId !== userId) throw new ForbiddenException();

    const updated = await this.prisma.cookingSession.update({
      where: { id: sessionId },
      data: {
        currentStep,
        completedSteps: completedSteps as any,
        lastActivityAt: new Date(),
      },
      include: { recipe: true },
    });

    return this.mapToDto(updated, updated.recipe);
  }

  async syncTimer(
    userId: string,
    sessionId: string,
    action: 'start' | 'pause' | 'reset' | 'adjust',
    durationSeconds?: number,
    remainingSeconds?: number,
  ): Promise<CookingSessionDto> {
    const session = await this.prisma.cookingSession.findUnique({
      where: { id: sessionId },
      include: { recipe: true },
    });

    if (!session) throw new NotFoundException('Cooking session not found');
    if (session.userId !== userId) throw new ForbiddenException();

    let timerDeadline: Date | null = null;
    let timerDurationSeconds = session.timerDurationSeconds;
    let timerRemainingSeconds = session.timerRemainingSeconds;
    let timerIsRunning = false;

    if (action === 'start') {
      const dur = durationSeconds ?? session.timerDurationSeconds ?? 300;
      const rem = remainingSeconds ?? dur;
      timerDeadline = new Date(Date.now() + rem * 1000);
      timerDurationSeconds = dur;
      timerRemainingSeconds = rem;
      timerIsRunning = true;
    } else if (action === 'pause') {
      timerIsRunning = false;
      timerDeadline = null;
      timerRemainingSeconds = remainingSeconds ?? session.timerRemainingSeconds;
    } else if (action === 'reset') {
      timerIsRunning = false;
      timerDeadline = null;
      timerRemainingSeconds = durationSeconds ?? session.timerDurationSeconds ?? 300;
      timerDurationSeconds = durationSeconds ?? session.timerDurationSeconds ?? 300;
    } else if (action === 'adjust') {
      timerDurationSeconds = durationSeconds ?? session.timerDurationSeconds;
      timerRemainingSeconds = remainingSeconds ?? session.timerRemainingSeconds;
      if (session.timerIsRunning && timerRemainingSeconds) {
        timerDeadline = new Date(Date.now() + timerRemainingSeconds * 1000);
        timerIsRunning = true;
      }
    }

    const updated = await this.prisma.cookingSession.update({
      where: { id: sessionId },
      data: {
        timerDeadline,
        timerDurationSeconds,
        timerRemainingSeconds,
        timerIsRunning,
        lastActivityAt: new Date(),
      },
      include: { recipe: true },
    });

    return this.mapToDto(updated, updated.recipe);
  }

  async completeSession(userId: string, sessionId: string): Promise<CookingSessionDto> {
    const session = await this.prisma.cookingSession.findUnique({
      where: { id: sessionId },
      include: { recipe: true },
    });

    if (!session) throw new NotFoundException('Session not found');
    if (session.userId !== userId) throw new ForbiddenException();

    const updated = await this.prisma.cookingSession.update({
      where: { id: sessionId },
      data: {
        status: CookingSessionStatus.COMPLETED,
        completedAt: new Date(),
        timerIsRunning: false,
        timerDeadline: null,
      },
      include: { recipe: true },
    });

    return this.mapToDto(updated, updated.recipe);
  }

  async cancelSession(userId: string, sessionId: string): Promise<CookingSessionDto> {
    const session = await this.prisma.cookingSession.findUnique({
      where: { id: sessionId },
      include: { recipe: true },
    });

    if (!session) throw new NotFoundException('Session not found');
    if (session.userId !== userId) throw new ForbiddenException();

    const updated = await this.prisma.cookingSession.update({
      where: { id: sessionId },
      data: {
        status: CookingSessionStatus.CANCELLED,
        timerIsRunning: false,
        timerDeadline: null,
      },
      include: { recipe: true },
    });

    return this.mapToDto(updated, updated.recipe);
  }

  private mapToDto(session: any, recipe: any): CookingSessionDto {
    return {
      id: session.id,
      userId: session.userId,
      recipeId: session.recipeId,
      recipeTitle: recipe ? recipe.titleUz : undefined,
      recipeImage: recipe ? recipe.featuredImage : undefined,
      servings: session.servings,
      currentStep: session.currentStep,
      completedSteps: (session.completedSteps as number[]) || [],
      status: session.status as CookingSessionStatus,
      timerDeadline: session.timerDeadline ? session.timerDeadline.toISOString() : null,
      timerDurationSeconds: session.timerDurationSeconds,
      timerRemainingSeconds: session.timerRemainingSeconds,
      timerIsRunning: session.timerIsRunning,
      lastActivityAt: session.lastActivityAt.toISOString(),
      createdAt: session.createdAt.toISOString(),
      completedAt: session.completedAt ? session.completedAt.toISOString() : null,
    };
  }
}
