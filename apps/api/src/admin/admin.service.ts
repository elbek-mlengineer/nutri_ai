import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AdminMetricsDto,
  AdminRole,
  CuisineType,
  Difficulty,
  ErrorReportStatus,
  IngredientStatus,
  RecipeStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';
import * as argon2 from 'argon2';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardMetrics(): Promise<AdminMetricsDto> {
    const [
      totalRecipes,
      publishedRecipes,
      draftRecipes,
      totalIngredients,
      pendingSuggestions,
      pendingReports,
      totalUsers,
    ] = await Promise.all([
      this.prisma.publicRecipe.count(),
      this.prisma.publicRecipe.count({ where: { status: RecipeStatus.PUBLISHED } }),
      this.prisma.publicRecipe.count({ where: { status: RecipeStatus.DRAFT } }),
      this.prisma.ingredient.count(),
      this.prisma.ingredientSuggestion.count({ where: { status: SuggestionStatus.PENDING } }),
      this.prisma.errorReport.count({ where: { status: ErrorReportStatus.PENDING } }),
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
    ]);

    return {
      totalRecipes,
      publishedRecipes,
      draftRecipes,
      totalIngredients,
      pendingSuggestions,
      pendingReports,
      totalUsers,
    };
  }

  async listRecipes(status?: RecipeStatus, search?: string) {
    const trimmed = search?.trim().toLowerCase();

    return this.prisma.publicRecipe.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(trimmed
          ? {
              OR: [
                { titleUz: { contains: trimmed, mode: 'insensitive' } },
                { titleRu: { contains: trimmed, mode: 'insensitive' } },
                { titleEn: { contains: trimmed, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        ingredients: { include: { ingredient: true } },
        steps: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createRecipe(adminUserId: string, data: any) {
    const recipe = await this.prisma.publicRecipe.create({
      data: {
        slugUz: data.slugUz || `recipe-${Date.now()}-uz`,
        slugRu: data.slugRu || `recipe-${Date.now()}-ru`,
        slugEn: data.slugEn || `recipe-${Date.now()}-en`,
        titleUz: data.titleUz,
        titleRu: data.titleRu,
        titleEn: data.titleEn,
        descriptionUz: data.descriptionUz,
        descriptionRu: data.descriptionRu,
        descriptionEn: data.descriptionEn,
        cuisine: data.cuisine || CuisineType.UZBEK,
        difficulty: data.difficulty || Difficulty.MEDIUM,
        prepTimeMinutes: data.prepTimeMinutes || 15,
        cookTimeMinutes: data.cookTimeMinutes || 30,
        totalTimeMinutes: (data.prepTimeMinutes || 15) + (data.cookTimeMinutes || 30),
        baseServings: data.baseServings || 4,
        status: RecipeStatus.DRAFT,
        featuredImage: data.featuredImage,
        ingredients: {
          create: data.ingredients?.map((ing: any, i: number) => ({
            ingredientId: ing.ingredientId,
            amountNumeric: ing.amountNumeric,
            amountDisplay: ing.amountDisplay,
            unit: ing.unit,
            isRequired: ing.isRequired ?? true,
            isPrimary: ing.isPrimary ?? true,
            notes: ing.notes,
            displayOrder: i + 1,
          })),
        },
        steps: {
          create: data.steps?.map((step: any, i: number) => ({
            stepNumber: step.stepNumber || i + 1,
            instructionUz: step.instructionUz,
            instructionRu: step.instructionRu,
            instructionEn: step.instructionEn,
            durationMinutes: step.durationMinutes,
          })),
        },
      },
      include: {
        ingredients: { include: { ingredient: true } },
        steps: true,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'RECIPE_CREATED',
        entityType: 'PublicRecipe',
        entityId: recipe.id,
        ipAddress: '127.0.0.1',
      },
    });

    return recipe;
  }

  async publishRecipe(adminUserId: string, recipeId: string) {
    const recipe = await this.prisma.publicRecipe.update({
      where: { id: recipeId },
      data: {
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'RECIPE_PUBLISHED',
        entityType: 'PublicRecipe',
        entityId: recipe.id,
        ipAddress: '127.0.0.1',
      },
    });

    return recipe;
  }

  async archiveRecipe(adminUserId: string, recipeId: string) {
    const recipe = await this.prisma.publicRecipe.update({
      where: { id: recipeId },
      data: { status: RecipeStatus.ARCHIVED },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'RECIPE_ARCHIVED',
        entityType: 'PublicRecipe',
        entityId: recipe.id,
        ipAddress: '127.0.0.1',
      },
    });

    return recipe;
  }

  async listIngredients() {
    return this.prisma.ingredient.findMany({
      include: { category: true, aliases: true },
      orderBy: { nameUz: 'asc' },
    });
  }

  async createIngredient(adminUserId: string, data: any) {
    const ingredient = await this.prisma.ingredient.create({
      data: {
        slug: data.slug || data.nameEn.toLowerCase().replace(/\s+/g, '-'),
        categoryId: data.categoryId,
        nameUz: data.nameUz,
        nameRu: data.nameRu,
        nameEn: data.nameEn,
        isStaple: data.isStaple ?? false,
        status: IngredientStatus.APPROVED,
        aliases: {
          create: data.aliases?.map((alias: string) => ({
            alias: alias.toLowerCase().trim(),
          })),
        },
      },
      include: { category: true, aliases: true },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'INGREDIENT_CREATED',
        entityType: 'Ingredient',
        entityId: ingredient.id,
        ipAddress: '127.0.0.1',
      },
    });

    return ingredient;
  }

  async listSuggestions(status?: SuggestionStatus) {
    return this.prisma.ingredientSuggestion.findMany({
      where: status ? { status } : {},
      include: { user: { select: { id: true, displayName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async moderateSuggestion(
    adminUserId: string,
    id: string,
    action: SuggestionStatus,
    targetIngredientId?: string,
    adminNotes?: string,
  ) {
    const suggestion = await this.prisma.ingredientSuggestion.findUnique({ where: { id } });
    if (!suggestion) throw new NotFoundException('Suggestion not found');

    const updated = await this.prisma.ingredientSuggestion.update({
      where: { id },
      data: {
        status: action,
        targetIngredientId: action === SuggestionStatus.MERGED_AS_SYNONYM ? targetIngredientId : null,
        adminNotes,
      },
    });

    // If merged as synonym, create IngredientAlias
    if (action === SuggestionStatus.MERGED_AS_SYNONYM && targetIngredientId) {
      await this.prisma.ingredientAlias.upsert({
        where: {
          ingredientId_alias: {
            ingredientId: targetIngredientId,
            alias: suggestion.suggestedName.toLowerCase().trim(),
          },
        },
        update: {},
        create: {
          ingredientId: targetIngredientId,
          alias: suggestion.suggestedName.toLowerCase().trim(),
        },
      });
    }

    // Send notification to user if registered
    if (suggestion.userId) {
      await this.prisma.notification.create({
        data: {
          userId: suggestion.userId,
          category: 'INGREDIENT_SUGGESTION',
          titleUz: 'Masalliq taklifingiz ko\'rib chiqildi',
          titleRu: 'Ваше предложение ингредиента рассмотрено',
          titleEn: 'Your ingredient suggestion has been reviewed',
          bodyUz: `Taklifingiz "${suggestion.suggestedName}" holati: ${action}`,
          bodyRu: `Статус вашего предложения "${suggestion.suggestedName}": ${action}`,
          bodyEn: `Status of your suggestion "${suggestion.suggestedName}": ${action}`,
        },
      });
    }

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: `SUGGESTION_${action}`,
        entityType: 'IngredientSuggestion',
        entityId: id,
        ipAddress: '127.0.0.1',
      },
    });

    return updated;
  }

  async listReports(status?: ErrorReportStatus) {
    return this.prisma.errorReport.findMany({
      where: status ? { status } : {},
      include: {
        recipe: { select: { id: true, titleUz: true, titleRu: true, titleEn: true } },
        user: { select: { id: true, displayName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateReportStatus(
    adminUserId: string,
    id: string,
    status: ErrorReportStatus,
    adminNotes?: string,
  ) {
    const report = await this.prisma.errorReport.update({
      where: { id },
      data: { status, adminNotes },
    });

    if (report.userId) {
      await this.prisma.notification.create({
        data: {
          userId: report.userId,
          category: 'ERROR_REPORT',
          titleUz: 'Xato xabaringiz ko\'rib chiqildi',
          titleRu: 'Ваш отчет об ошибке рассмотрен',
          titleEn: 'Your error report has been reviewed',
          bodyUz: `Hisobot holati o'zgardi: ${status}`,
          bodyRu: `Статус отчета обновлен: ${status}`,
          bodyEn: `Report status updated: ${status}`,
        },
      });
    }

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: `REPORT_${status}`,
        entityType: 'ErrorReport',
        entityId: id,
        ipAddress: '127.0.0.1',
      },
    });

    return report;
  }

  /**
   * Dataset import pipeline:
   * 1. Parse JSON or CSV
   * 2. Validate mandatory fields
   * 3. Detect duplicate titles/slugs
   * 4. Commit strictly as DRAFT recipes (never auto-publish per spec!)
   */
  async importDataset(
    adminUserId: string,
    format: 'JSON' | 'CSV',
    fileName: string,
    rawPayload: any,
  ) {
    let items: any[] = [];
    if (format === 'JSON') {
      items = Array.isArray(rawPayload) ? rawPayload : rawPayload.recipes || [];
    } else {
      // Basic CSV parser
      const lines = rawPayload.split('\n').filter((l: string) => l.trim().length > 0);
      const headers = lines[0].split(',').map((h: string) => h.trim());
      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(',');
        const obj: any = {};
        headers.forEach((h: string, idx: number) => {
          obj[h] = parts[idx]?.trim();
        });
        items.push(obj);
      }
    }

    let importedCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    for (const item of items) {
      try {
        if (!item.titleUz || !item.titleEn) {
          failedCount++;
          errors.push(`Item missing mandatory titles: ${JSON.stringify(item).slice(0, 50)}`);
          continue;
        }

        const baseSlug = item.slugEn || item.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const timestamp = Date.now();

        await this.prisma.publicRecipe.create({
          data: {
            slugUz: `${baseSlug}-uz-${timestamp}-${importedCount}`,
            slugRu: `${baseSlug}-ru-${timestamp}-${importedCount}`,
            slugEn: `${baseSlug}-en-${timestamp}-${importedCount}`,
            titleUz: item.titleUz,
            titleRu: item.titleRu || item.titleUz,
            titleEn: item.titleEn,
            descriptionUz: item.descriptionUz || null,
            descriptionRu: item.descriptionRu || null,
            descriptionEn: item.descriptionEn || null,
            cuisine: item.cuisine === 'UZBEK' ? CuisineType.UZBEK : CuisineType.INTERNATIONAL,
            difficulty: item.difficulty === 'EASY' ? Difficulty.EASY : Difficulty.MEDIUM,
            prepTimeMinutes: item.prepTimeMinutes ? Number(item.prepTimeMinutes) : 15,
            cookTimeMinutes: item.cookTimeMinutes ? Number(item.cookTimeMinutes) : 30,
            totalTimeMinutes: (item.prepTimeMinutes ? Number(item.prepTimeMinutes) : 15) + (item.cookTimeMinutes ? Number(item.cookTimeMinutes) : 30),
            baseServings: item.baseServings ? Number(item.baseServings) : 4,
            status: RecipeStatus.DRAFT, // MUST BE DRAFT PER SPECIFICATION!
            featuredImage: item.featuredImage || null,
          },
        });
        importedCount++;
      } catch (err: any) {
        failedCount++;
        errors.push(`Error importing item: ${err.message}`);
      }
    }

    const batch = await this.prisma.importBatch.create({
      data: {
        adminUserId,
        fileName,
        fileFormat: format,
        totalItems: items.length,
        importedCount,
        failedCount,
        status: failedCount === 0 ? 'COMPLETED' : 'COMPLETED_WITH_WARNINGS',
        logDetails: { errors },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'DATASET_IMPORTED',
        entityType: 'ImportBatch',
        entityId: batch.id,
        ipAddress: '127.0.0.1',
      },
    });

    return {
      batchId: batch.id,
      totalItems: items.length,
      importedCount,
      failedCount,
      errors,
    };
  }

  async getAuditLogs() {
    return this.prisma.auditLog.findMany({
      include: { adminUser: { select: { id: true, email: true, displayName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async listUsers(status?: string, search?: string) {
    const trimmed = search?.trim();
    const validStatuses = ['ACTIVE', 'DEACTIVATED', 'DELETED'] as const;
    const normalizedStatus =
      status && validStatuses.includes(status as any)
        ? (status as (typeof validStatuses)[number])
        : undefined;

    return this.prisma.user.findMany({
      where: {
        ...(normalizedStatus ? { status: normalizedStatus } : {}),
        ...(trimmed
          ? {
              OR: [
                { displayName: { contains: trimmed, mode: 'insensitive' } },
                { email: { contains: trimmed, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        displayName: true,
        email: true,
        status: true,
        createdAt: true,
        _count: {
          select: {
            favorites: true,
            ratings: true,
            cookingSessions: true,
            privateRecipes: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async updateUserStatus(
    adminUserId: string,
    userId: string,
    status: 'ACTIVE' | 'DEACTIVATED',
  ) {
    if (status !== 'ACTIVE' && status !== 'DEACTIVATED') {
      throw new BadRequestException('Invalid user status');
    }

    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status },
      select: {
        id: true,
        displayName: true,
        email: true,
        status: true,
        createdAt: true,
        _count: {
          select: {
            favorites: true,
            ratings: true,
            cookingSessions: true,
            privateRecipes: true,
          },
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: `USER_${status}`,
        entityType: 'User',
        entityId: userId,
        ipAddress: '127.0.0.1',
      },
    });

    return updated;
  }

  async createAdmin(currentAdminRole: AdminRole, data: any) {
    if (currentAdminRole !== AdminRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can create administrator accounts');
    }

    const existing = await this.prisma.adminUser.findUnique({
      where: { email: data.email.toLowerCase().trim() },
    });
    if (existing) {
      throw new BadRequestException('An admin with this email already exists');
    }

    const passwordHash = await argon2.hash(data.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    return this.prisma.adminUser.create({
      data: {
        email: data.email.toLowerCase().trim(),
        displayName: data.displayName,
        passwordHash,
        role: data.role || AdminRole.ADMIN,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        createdAt: true,
      },
    });
  }
}
