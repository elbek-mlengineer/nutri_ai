import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  Difficulty,
  PrivateRecipeDto,
  PrivateRecipeInputDto,
  PrivateRecipeStatus,
} from '@recipe-finder/contracts';

@Injectable()
export class MyRecipeService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, status?: PrivateRecipeStatus, search?: string): Promise<PrivateRecipeDto[]> {
    const trimmed = search?.trim().toLowerCase();

    const recipes = await this.prisma.privateRecipe.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(trimmed ? { title: { contains: trimmed, mode: 'insensitive' } } : {}),
      },
      include: {
        ingredients: { orderBy: { displayOrder: 'asc' } },
        steps: { orderBy: { stepNumber: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return recipes.map((r) => this.mapToDto(r));
  }

  async listDeleted(userId: string): Promise<(PrivateRecipeDto & { deletedAt: string })[]> {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const recipes = await this.prisma.privateRecipe.findMany({
      where: {
        userId,
        deletedAt: {
          not: null,
          gte: sevenDaysAgo,
        },
      },
      include: {
        ingredients: { orderBy: { displayOrder: 'asc' } },
        steps: { orderBy: { stepNumber: 'asc' } },
      },
      orderBy: { deletedAt: 'desc' },
    });

    return recipes.map((r) => ({
      ...this.mapToDto(r),
      deletedAt: r.deletedAt!.toISOString(),
    }));
  }

  async getById(userId: string, id: string): Promise<PrivateRecipeDto> {
    const recipe = await this.prisma.privateRecipe.findUnique({
      where: { id },
      include: {
        ingredients: { orderBy: { displayOrder: 'asc' } },
        steps: { orderBy: { stepNumber: 'asc' } },
      },
    });

    if (!recipe || recipe.deletedAt) {
      throw new NotFoundException('Recipe not found');
    }
    if (recipe.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return this.mapToDto(recipe);
  }

  async create(userId: string, dto: PrivateRecipeInputDto): Promise<PrivateRecipeDto> {
    const recipe = await this.prisma.privateRecipe.create({
      data: {
        userId,
        title: dto.title || 'Untitled Draft',
        description: dto.description,
        prepTimeMinutes: dto.prepTimeMinutes,
        cookTimeMinutes: dto.cookTimeMinutes,
        servings: dto.servings || 4,
        difficulty: dto.difficulty,
        status: dto.status || PrivateRecipeStatus.DRAFT,
        revision: 1,
        imageUrl: dto.imageUrl,
        ingredients: {
          create: dto.ingredients?.map((ing, i) => ({
            name: ing.name,
            amount: ing.amount,
            unit: ing.unit,
            displayOrder: i + 1,
          })),
        },
        steps: {
          create: dto.steps?.map((step, i) => ({
            stepNumber: step.stepNumber || i + 1,
            instruction: step.instruction,
            durationMinutes: step.durationMinutes,
          })),
        },
      },
      include: {
        ingredients: { orderBy: { displayOrder: 'asc' } },
        steps: { orderBy: { stepNumber: 'asc' } },
      },
    });

    return this.mapToDto(recipe);
  }

  async update(userId: string, id: string, dto: PrivateRecipeInputDto): Promise<PrivateRecipeDto> {
    const existing = await this.prisma.privateRecipe.findUnique({
      where: { id },
    });

    if (!existing || existing.deletedAt) throw new NotFoundException('Recipe not found');
    if (existing.userId !== userId) throw new ForbiddenException('Access denied');

    // Optimistic conflict detection if revision provided
    if (dto.revision !== undefined && dto.revision !== existing.revision) {
      throw new ConflictException({
        message: 'Conflict: This recipe was updated elsewhere. Please refresh before saving.',
        serverRevision: existing.revision,
      });
    }

    // Replace ingredients and steps within transaction
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.ingredients) {
        await tx.privateRecipeIngredient.deleteMany({ where: { privateRecipeId: id } });
        if (dto.ingredients.length > 0) {
          await tx.privateRecipeIngredient.createMany({
            data: dto.ingredients.map((ing, i) => ({
              privateRecipeId: id,
              name: ing.name,
              amount: ing.amount,
              unit: ing.unit,
              displayOrder: i + 1,
            })),
          });
        }
      }

      if (dto.steps) {
        await tx.privateRecipeStep.deleteMany({ where: { privateRecipeId: id } });
        if (dto.steps.length > 0) {
          await tx.privateRecipeStep.createMany({
            data: dto.steps.map((st, i) => ({
              privateRecipeId: id,
              stepNumber: st.stepNumber || i + 1,
              instruction: st.instruction,
              durationMinutes: st.durationMinutes,
            })),
          });
        }
      }

      return tx.privateRecipe.update({
        where: { id },
        data: {
          title: dto.title !== undefined ? dto.title : existing.title,
          description: dto.description !== undefined ? dto.description : existing.description,
          prepTimeMinutes: dto.prepTimeMinutes !== undefined ? dto.prepTimeMinutes : existing.prepTimeMinutes,
          cookTimeMinutes: dto.cookTimeMinutes !== undefined ? dto.cookTimeMinutes : existing.cookTimeMinutes,
          servings: dto.servings !== undefined ? dto.servings : existing.servings,
          difficulty: dto.difficulty !== undefined ? dto.difficulty : existing.difficulty,
          status: dto.status !== undefined ? dto.status : existing.status,
          imageUrl: dto.imageUrl !== undefined ? dto.imageUrl : existing.imageUrl,
          revision: existing.revision + 1,
        },
        include: {
          ingredients: { orderBy: { displayOrder: 'asc' } },
          steps: { orderBy: { stepNumber: 'asc' } },
        },
      });
    });

    return this.mapToDto(updated);
  }

  async softDelete(userId: string, id: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.privateRecipe.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Recipe not found');
    if (existing.userId !== userId) throw new ForbiddenException();

    await this.prisma.privateRecipe.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return { success: true };
  }

  async restore(userId: string, id: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.privateRecipe.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Recipe not found');
    if (existing.userId !== userId) throw new ForbiddenException();

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    if (existing.deletedAt && existing.deletedAt < sevenDaysAgo) {
      throw new NotFoundException('Restore window (7 days) has expired');
    }

    await this.prisma.privateRecipe.update({
      where: { id },
      data: { deletedAt: null },
    });

    return { success: true };
  }

  private mapToDto(r: any): PrivateRecipeDto {
    return {
      id: r.id,
      userId: r.userId,
      title: r.title,
      description: r.description,
      prepTimeMinutes: r.prepTimeMinutes,
      cookTimeMinutes: r.cookTimeMinutes,
      servings: r.servings,
      difficulty: r.difficulty as Difficulty,
      status: r.status as PrivateRecipeStatus,
      revision: r.revision,
      imageUrl: r.imageUrl,
      ingredients: (r.ingredients || []).map((i: any) => ({
        name: i.name,
        amount: i.amount,
        unit: i.unit,
        displayOrder: i.displayOrder,
      })),
      steps: (r.steps || []).map((s: any) => ({
        stepNumber: s.stepNumber,
        instruction: s.instruction,
        durationMinutes: s.durationMinutes,
      })),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
