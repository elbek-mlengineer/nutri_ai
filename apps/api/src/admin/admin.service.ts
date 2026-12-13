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
  ErrorReportCategory,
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
        ingredients: {
          include: { ingredient: true },
          orderBy: { displayOrder: 'asc' },
        },
        steps: { orderBy: { stepNumber: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createRecipe(adminUserId: string, data: any) {
    if (!data.titleUz?.trim() || !data.titleEn?.trim()) {
      throw new BadRequestException('titleUz and titleEn are required');
    }

    const baseSlug = (data.slugEn || data.titleEn)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'recipe';
    const stamp = Date.now();
    const prep = Number(data.prepTimeMinutes) || 15;
    const cook = Number(data.cookTimeMinutes) || 30;

    const recipe = await this.prisma.publicRecipe.create({
      data: {
        slugUz: data.slugUz || `${baseSlug}-${stamp}-uz`,
        slugRu: data.slugRu || `${baseSlug}-${stamp}-ru`,
        slugEn: data.slugEn || `${baseSlug}-${stamp}-en`,
        titleUz: data.titleUz.trim(),
        titleRu: (data.titleRu || data.titleUz).trim(),
        titleEn: data.titleEn.trim(),
        descriptionUz: data.descriptionUz || null,
        descriptionRu: data.descriptionRu || null,
        descriptionEn: data.descriptionEn || null,
        cuisine: data.cuisine || CuisineType.UZBEK,
        difficulty: data.difficulty || Difficulty.MEDIUM,
        prepTimeMinutes: prep,
        cookTimeMinutes: cook,
        totalTimeMinutes: prep + cook,
        baseServings: Number(data.baseServings) || 4,
        status: RecipeStatus.DRAFT,
        featuredImage: data.featuredImage || null,
        ingredients: {
          create: (data.ingredients || [])
            .filter((ing: any) => ing.ingredientId)
            .map((ing: any, i: number) => ({
              ingredientId: ing.ingredientId,
              amountNumeric:
                ing.amountNumeric !== '' && ing.amountNumeric !== null && ing.amountNumeric !== undefined
                  ? Number(ing.amountNumeric)
                  : null,
              amountDisplay: ing.amountDisplay || null,
              unit: ing.unit || null,
              isRequired: ing.isRequired ?? true,
              isPrimary: ing.isPrimary ?? true,
              notes: ing.notes || null,
              displayOrder: i + 1,
            })),
        },
        steps: {
          create: (data.steps || [])
            .filter((step: any) => step.instructionUz?.trim())
            .map((step: any, i: number) => ({
              stepNumber: i + 1,
              instructionUz: step.instructionUz.trim(),
              instructionRu: (step.instructionRu || step.instructionUz).trim(),
              instructionEn: (step.instructionEn || step.instructionUz).trim(),
              imageUrl: step.imageUrl || null,
              durationMinutes:
                step.durationMinutes !== '' &&
                step.durationMinutes !== null &&
                step.durationMinutes !== undefined
                  ? Number(step.durationMinutes)
                  : null,
            })),
        },
      },
      include: {
        ingredients: { include: { ingredient: true }, orderBy: { displayOrder: 'asc' } },
        steps: { orderBy: { stepNumber: 'asc' } },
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

  async updateRecipe(adminUserId: string, recipeId: string, data: any) {
    const existing = await this.prisma.publicRecipe.findUnique({ where: { id: recipeId } });
    if (!existing) {
      throw new NotFoundException('Recipe not found');
    }

    if (!data.titleUz?.trim() || !data.titleEn?.trim()) {
      throw new BadRequestException('titleUz and titleEn are required');
    }

    const prep = Number(data.prepTimeMinutes) || 0;
    const cook = Number(data.cookTimeMinutes) || 0;

    const recipe = await this.prisma.$transaction(async (tx) => {
      if (Array.isArray(data.ingredients)) {
        await tx.recipeIngredient.deleteMany({ where: { recipeId } });
      }
      if (Array.isArray(data.steps)) {
        await tx.recipeStep.deleteMany({ where: { recipeId } });
      }

      return tx.publicRecipe.update({
        where: { id: recipeId },
        data: {
          titleUz: data.titleUz.trim(),
          titleRu: (data.titleRu || data.titleUz).trim(),
          titleEn: data.titleEn.trim(),
          descriptionUz: data.descriptionUz || null,
          descriptionRu: data.descriptionRu || null,
          descriptionEn: data.descriptionEn || null,
          cuisine: data.cuisine || existing.cuisine,
          difficulty: data.difficulty || existing.difficulty,
          prepTimeMinutes: prep,
          cookTimeMinutes: cook,
          totalTimeMinutes: prep + cook,
          baseServings: Number(data.baseServings) || existing.baseServings,
          featuredImage: data.featuredImage ?? existing.featuredImage,
          ...(Array.isArray(data.ingredients)
            ? {
                ingredients: {
                  create: data.ingredients
                    .filter((ing: any) => ing.ingredientId)
                    .map((ing: any, i: number) => ({
                      ingredientId: ing.ingredientId,
                      amountNumeric:
                        ing.amountNumeric !== '' &&
                        ing.amountNumeric !== null &&
                        ing.amountNumeric !== undefined
                          ? Number(ing.amountNumeric)
                          : null,
                      amountDisplay: ing.amountDisplay || null,
                      unit: ing.unit || null,
                      isRequired: ing.isRequired ?? true,
                      isPrimary: ing.isPrimary ?? true,
                      notes: ing.notes || null,
                      displayOrder: i + 1,
                    })),
                },
              }
            : {}),
          ...(Array.isArray(data.steps)
            ? {
                steps: {
                  create: data.steps
                    .filter((step: any) => step.instructionUz?.trim())
                    .map((step: any, i: number) => ({
                      stepNumber: i + 1,
                      instructionUz: step.instructionUz.trim(),
                      instructionRu: (step.instructionRu || step.instructionUz).trim(),
                      instructionEn: (step.instructionEn || step.instructionUz).trim(),
                      imageUrl: step.imageUrl || null,
                      durationMinutes:
                        step.durationMinutes !== '' &&
                        step.durationMinutes !== null &&
                        step.durationMinutes !== undefined
                          ? Number(step.durationMinutes)
                          : null,
                    })),
                },
              }
            : {}),
        },
        include: {
          ingredients: { include: { ingredient: true }, orderBy: { displayOrder: 'asc' } },
          steps: { orderBy: { stepNumber: 'asc' } },
        },
      });
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'RECIPE_UPDATED',
        entityType: 'PublicRecipe',
        entityId: recipe.id,
        ipAddress: '127.0.0.1',
      },
    });

    return recipe;
  }

  async deleteRecipe(adminUserId: string, recipeId: string) {
    const existing = await this.prisma.publicRecipe.findUnique({ where: { id: recipeId } });
    if (!existing) {
      throw new NotFoundException('Recipe not found');
    }

    await this.prisma.publicRecipe.delete({ where: { id: recipeId } });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'RECIPE_DELETED',
        entityType: 'PublicRecipe',
        entityId: recipeId,
        ipAddress: '127.0.0.1',
      },
    });

    return { success: true, id: recipeId };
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
   * 3. Resolve or auto-create ingredients & categories
   * 4. Create new DRAFT recipes or enrich existing ones with ingredients & steps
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

    const defaultCategories: Record<
      string,
      { nameUz: string; nameRu: string; nameEn: string; displayOrder: number }
    > = {
      vegetables: { nameUz: 'Sabzavotlar', nameRu: 'Овощи', nameEn: 'Vegetables', displayOrder: 1 },
      meat: { nameUz: "Go'sht va Parranda", nameRu: 'Мясо и птица', nameEn: 'Meat and Poultry', displayOrder: 2 },
      grains: { nameUz: 'Don va Yormalar', nameRu: 'Крупы и злаки', nameEn: 'Grains and Cereals', displayOrder: 3 },
      'dairy-eggs': { nameUz: 'Sut mahsulotlari va Tuxum', nameRu: 'Молочные продукты и яйца', nameEn: 'Dairy and Eggs', displayOrder: 4 },
      'oils-fats': { nameUz: "Yog'lar", nameRu: 'Масла и жиры', nameEn: 'Oils and Fats', displayOrder: 5 },
      'herbs-spices': { nameUz: "Ziravorlar va Ko'katlar", nameRu: 'Специи и зелень', nameEn: 'Herbs and Spices', displayOrder: 6 },
      legumes: { nameUz: 'Dukkaklilar', nameRu: 'Бобовые', nameEn: 'Legumes', displayOrder: 7 },
      'fruits-nuts': { nameUz: "Mevalar va Yong'oqlar", nameRu: 'Фрукты и орехи', nameEn: 'Fruits and Nuts', displayOrder: 8 },
      'bakery-pasta': { nameUz: 'Un va Xamir mahsulotlari', nameRu: 'Мука, хлеб и паста', nameEn: 'Flour, Bread and Pasta', displayOrder: 9 },
      'sauces-condiments': { nameUz: 'Souslar va Qo\'shimchalar', nameRu: 'Соусы и добавки', nameEn: 'Sauces and Condiments', displayOrder: 10 },
      seafood: { nameUz: 'Baliq va Dengiz mahsulotlari', nameRu: 'Рыба и морепродукты', nameEn: 'Fish and Seafood', displayOrder: 11 },
      beverages: { nameUz: 'Ichimliklar', nameRu: 'Напитки', nameEn: 'Beverages', displayOrder: 12 },
    };

    const existingCategories = await this.prisma.ingredientCategory.findMany();
    const categoryMap = new Map<string, string>(
      existingCategories.map((c) => [c.slug, c.id]),
    );

    const ensureCategoryId = async (rawSlug?: string): Promise<string> => {
      const slug = (rawSlug || 'vegetables').toLowerCase().trim();
      const cached = categoryMap.get(slug);
      if (cached) return cached;

      const meta = defaultCategories[slug] || {
        nameUz: slug,
        nameRu: slug,
        nameEn: slug,
        displayOrder: 99,
      };
      const created = await this.prisma.ingredientCategory.upsert({
        where: { slug },
        update: {},
        create: { slug, ...meta },
      });
      categoryMap.set(slug, created.id);
      return created.id;
    };

    const existingIngredients = await this.prisma.ingredient.findMany();
    const ingredientBySlug = new Map<string, string>();
    const ingredientByName = new Map<string, string>();
    for (const ing of existingIngredients) {
      ingredientBySlug.set(ing.slug.toLowerCase(), ing.id);
      ingredientByName.set(ing.nameUz.toLowerCase(), ing.id);
      ingredientByName.set(ing.nameEn.toLowerCase(), ing.id);
      ingredientByName.set(ing.nameRu.toLowerCase(), ing.id);
    }

    const resolveIngredientId = async (ing: any): Promise<string | null> => {
      if (ing.ingredientId) return ing.ingredientId;
      const rawNameEn = (ing.nameEn || ing.nameUz || '').trim();
      const rawNameUz = (ing.nameUz || ing.nameEn || '').trim();
      if (!rawNameEn && !rawNameUz) return null;

      const slug = (
        ing.slug ||
        rawNameEn
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
      ).toLowerCase();

      const found =
        ingredientBySlug.get(slug) ||
        ingredientByName.get(rawNameUz.toLowerCase()) ||
        ingredientByName.get(rawNameEn.toLowerCase());
      if (found) return found;

      const categoryId = await ensureCategoryId(ing.category);
      const nameRu = (ing.nameRu || rawNameUz).trim();
      const aliasSet = new Set<string>(
        [rawNameUz, nameRu, rawNameEn, ...(Array.isArray(ing.aliases) ? ing.aliases : [])]
          .map((a) => String(a || '').toLowerCase().trim())
          .filter((a) => a.length > 0),
      );

      const created = await this.prisma.ingredient.upsert({
        where: { slug },
        update: {},
        create: {
          slug,
          categoryId,
          nameUz: rawNameUz,
          nameRu,
          nameEn: rawNameEn,
          isStaple: Boolean(ing.isStaple),
          status: IngredientStatus.APPROVED,
          aliases: {
            create: Array.from(aliasSet).map((alias) => ({
              alias,
              locale: 'ALL',
            })),
          },
        },
      });

      ingredientBySlug.set(slug, created.id);
      ingredientByName.set(rawNameUz.toLowerCase(), created.id);
      ingredientByName.set(rawNameEn.toLowerCase(), created.id);
      ingredientByName.set(nameRu.toLowerCase(), created.id);
      return created.id;
    };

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

        const prepTimeMinutes = item.prepTimeMinutes ? Number(item.prepTimeMinutes) : 15;
        const cookTimeMinutes = item.cookTimeMinutes ? Number(item.cookTimeMinutes) : 30;
        const totalTimeMinutes = prepTimeMinutes + cookTimeMinutes;
        const baseServings = item.baseServings ? Number(item.baseServings) : 4;
        const cuisine = item.cuisine === 'UZBEK' ? CuisineType.UZBEK : CuisineType.INTERNATIONAL;
        const difficulty =
          item.difficulty === 'EASY'
            ? Difficulty.EASY
            : item.difficulty === 'HARD'
              ? Difficulty.HARD
              : Difficulty.MEDIUM;

        // Prepare ingredients payload if provided
        const ingredientCreates: any[] = [];
        if (Array.isArray(item.ingredients) && item.ingredients.length > 0) {
          const seenIngredientIds = new Set<string>();
          for (let idx = 0; idx < item.ingredients.length; idx++) {
            const ing = item.ingredients[idx];
            const ingredientId = await resolveIngredientId(ing);
            if (!ingredientId || seenIngredientIds.has(ingredientId)) continue;
            seenIngredientIds.add(ingredientId);

            const amountNum =
              ing.amountNumeric !== undefined && ing.amountNumeric !== null && !Number.isNaN(Number(ing.amountNumeric))
                ? Number(ing.amountNumeric)
                : null;
            ingredientCreates.push({
              ingredientId,
              amountNumeric: amountNum,
              amountDisplay: ing.amountDisplay !== undefined ? String(ing.amountDisplay) : amountNum !== null ? String(amountNum) : null,
              unit: ing.unit ? String(ing.unit) : null,
              isRequired: ing.isRequired !== undefined ? Boolean(ing.isRequired) : true,
              isPrimary: ing.isPrimary !== undefined ? Boolean(ing.isPrimary) : idx < 4,
              notes: ing.notes ? String(ing.notes) : null,
              displayOrder: idx + 1,
            });
          }
        }

        // Prepare steps payload if provided
        const stepCreates: any[] = [];
        if (Array.isArray(item.steps) && item.steps.length > 0) {
          for (let idx = 0; idx < item.steps.length; idx++) {
            const step = item.steps[idx];
            if (!step.instructionUz && !step.instructionEn) continue;
            stepCreates.push({
              stepNumber: step.stepNumber ? Number(step.stepNumber) : idx + 1,
              instructionUz: step.instructionUz || step.instructionEn,
              instructionRu: step.instructionRu || step.instructionUz || step.instructionEn,
              instructionEn: step.instructionEn || step.instructionUz,
              durationMinutes:
                step.durationMinutes !== undefined && step.durationMinutes !== null && !Number.isNaN(Number(step.durationMinutes))
                  ? Number(step.durationMinutes)
                  : null,
            });
          }
        }

        // Check if recipe already exists by titleUz or titleEn to enrich instead of duplicating
        const existingRecipe = await this.prisma.publicRecipe.findFirst({
          where: {
            OR: [
              { titleUz: { equals: item.titleUz, mode: 'insensitive' } },
              { titleEn: { equals: item.titleEn, mode: 'insensitive' } },
            ],
          },
          select: { id: true },
        });

        if (existingRecipe) {
          await this.prisma.publicRecipe.update({
            where: { id: existingRecipe.id },
            data: {
              titleUz: item.titleUz,
              titleRu: item.titleRu || item.titleUz,
              titleEn: item.titleEn,
              descriptionUz: item.descriptionUz || null,
              descriptionRu: item.descriptionRu || null,
              descriptionEn: item.descriptionEn || null,
              cuisine,
              difficulty,
              prepTimeMinutes,
              cookTimeMinutes,
              totalTimeMinutes,
              baseServings,
              featuredImage: item.featuredImage || undefined,
              ...(ingredientCreates.length > 0
                ? {
                    ingredients: {
                      deleteMany: {},
                      create: ingredientCreates,
                    },
                  }
                : {}),
              ...(stepCreates.length > 0
                ? {
                    steps: {
                      deleteMany: {},
                      create: stepCreates,
                    },
                  }
                : {}),
            },
          });
        } else {
          const baseSlug = (item.slugEn || item.titleEn)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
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
              cuisine,
              difficulty,
              prepTimeMinutes,
              cookTimeMinutes,
              totalTimeMinutes,
              baseServings,
              status: RecipeStatus.DRAFT, // MUST BE DRAFT PER SPECIFICATION!
              featuredImage: item.featuredImage || null,
              ...(ingredientCreates.length > 0
                ? { ingredients: { create: ingredientCreates } }
                : {}),
              ...(stepCreates.length > 0 ? { steps: { create: stepCreates } } : {}),
            },
          });
        }
        importedCount++;
      } catch (err: any) {
        failedCount++;
        errors.push(`Error importing item "${item?.titleUz || '?'}": ${err.message}`);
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
        avatarUrl: true,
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

  async getUserDetails(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        displayName: true,
        email: true,
        avatarUrl: true,
        status: true,
        passwordHash: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,
        preferences: {
          select: {
            language: true,
            theme: true,
            historyEnabled: true,
            notifySuggestions: true,
            notifyReports: true,
            notifySecurity: true,
            updatedAt: true,
          },
        },
        identities: {
          select: {
            id: true,
            provider: true,
            providerUserId: true,
            providerEmail: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        sessions: {
          select: {
            id: true,
            ipAddress: true,
            deviceInfo: true,
            userAgent: true,
            lastActivityAt: true,
            expiresAt: true,
            revokedAt: true,
            createdAt: true,
          },
          orderBy: { lastActivityAt: 'desc' },
          take: 20,
        },
        favorites: {
          select: {
            id: true,
            createdAt: true,
            recipe: {
              select: {
                id: true,
                titleUz: true,
                titleEn: true,
                cuisine: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        ratings: {
          select: {
            id: true,
            rating: true,
            updatedAt: true,
            recipe: {
              select: {
                id: true,
                titleUz: true,
                titleEn: true,
              },
            },
          },
          orderBy: { updatedAt: 'desc' },
          take: 20,
        },
        privateRecipes: {
          select: {
            id: true,
            title: true,
            status: true,
            servings: true,
            deletedAt: true,
            createdAt: true,
            updatedAt: true,
            _count: {
              select: {
                ingredients: true,
                steps: true,
              },
            },
          },
          orderBy: { updatedAt: 'desc' },
          take: 20,
        },
        cookingSessions: {
          select: {
            id: true,
            status: true,
            currentStep: true,
            servings: true,
            lastActivityAt: true,
            completedAt: true,
            createdAt: true,
            recipe: {
              select: {
                id: true,
                titleUz: true,
              },
            },
          },
          orderBy: { lastActivityAt: 'desc' },
          take: 20,
        },
        searchHistories: {
          select: {
            id: true,
            queryText: true,
            ingredientIds: true,
            filters: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        suggestions: {
          select: {
            id: true,
            suggestedName: true,
            categoryGuess: true,
            status: true,
            adminNotes: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        errorReports: {
          select: {
            id: true,
            category: true,
            description: true,
            status: true,
            adminNotes: true,
            createdAt: true,
            recipe: {
              select: {
                id: true,
                titleUz: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        notifications: {
          select: {
            id: true,
            category: true,
            titleUz: true,
            bodyUz: true,
            isRead: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        _count: {
          select: {
            favorites: true,
            ratings: true,
            cookingSessions: true,
            privateRecipes: true,
            sessions: true,
            identities: true,
            searchHistories: true,
            suggestions: true,
            errorReports: true,
            notifications: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { passwordHash, ...safeUser } = user;
    return {
      ...safeUser,
      hasPassword: Boolean(passwordHash),
    };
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

  async getCurrentAdmin(adminUserId: string) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: adminUserId },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    if (!admin) {
      throw new NotFoundException('Admin account not found');
    }
    return admin;
  }

  async listAdmins(currentAdminRole: AdminRole) {
    if (currentAdminRole !== AdminRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can view administrator accounts');
    }

    return this.prisma.adminUser.findMany({
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        lastLoginAt: true,
        createdAt: true,
        _count: {
          select: {
            auditLogs: true,
            importBatches: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAdmin(currentAdminId: string, currentAdminRole: AdminRole, data: any) {
    if (currentAdminRole !== AdminRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can create administrator accounts');
    }

    if (!data.email?.trim() || !data.displayName?.trim() || !data.password || data.password.length < 8) {
      throw new BadRequestException('Email, displayName and password (min 8 chars) are required');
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

    const created = await this.prisma.adminUser.create({
      data: {
        email: data.email.toLowerCase().trim(),
        displayName: data.displayName.trim(),
        passwordHash,
        role: data.role || AdminRole.ADMIN,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        lastLoginAt: true,
        createdAt: true,
        _count: {
          select: {
            auditLogs: true,
            importBatches: true,
          },
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId: currentAdminId,
        action: 'ADMIN_CREATED',
        entityType: 'AdminUser',
        entityId: created.id,
        ipAddress: '127.0.0.1',
      },
    });

    return created;
  }

  async updateAdmin(
    currentAdminId: string,
    currentAdminRole: AdminRole,
    targetAdminId: string,
    data: { displayName?: string; role?: AdminRole },
  ) {
    if (currentAdminRole !== AdminRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can update administrator accounts');
    }

    const existing = await this.prisma.adminUser.findUnique({ where: { id: targetAdminId } });
    if (!existing) {
      throw new NotFoundException('Administrator not found');
    }

    if (currentAdminId === targetAdminId && data.role && data.role !== AdminRole.SUPER_ADMIN) {
      throw new BadRequestException('You cannot demote your own SUPER_ADMIN role');
    }

    const updated = await this.prisma.adminUser.update({
      where: { id: targetAdminId },
      data: {
        ...(data.displayName?.trim() ? { displayName: data.displayName.trim() } : {}),
        ...(data.role ? { role: data.role } : {}),
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        lastLoginAt: true,
        createdAt: true,
        _count: {
          select: {
            auditLogs: true,
            importBatches: true,
          },
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId: currentAdminId,
        action: 'ADMIN_UPDATED',
        entityType: 'AdminUser',
        entityId: targetAdminId,
        ipAddress: '127.0.0.1',
      },
    });

    return updated;
  }

  async deleteAdmin(currentAdminId: string, currentAdminRole: AdminRole, targetAdminId: string) {
    if (currentAdminRole !== AdminRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can delete administrator accounts');
    }

    if (currentAdminId === targetAdminId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const existing = await this.prisma.adminUser.findUnique({ where: { id: targetAdminId } });
    if (!existing) {
      throw new NotFoundException('Administrator not found');
    }

    await this.prisma.adminUser.delete({ where: { id: targetAdminId } });

    await this.prisma.auditLog.create({
      data: {
        adminUserId: currentAdminId,
        action: 'ADMIN_DELETED',
        entityType: 'AdminUser',
        entityId: targetAdminId,
        ipAddress: '127.0.0.1',
      },
    });

    return { success: true, id: targetAdminId };
  }

  // ----------------------------------------
  // RECIPE TRANSLATIONS MODERATION
  // ----------------------------------------

  async listRecipeTranslations(
    filter: 'ALL' | 'NEEDS_REVIEW' | 'COMPLETE' | 'REPORTED' = 'NEEDS_REVIEW',
    localeFocus: 'ALL' | 'UZ' | 'RU' | 'EN' = 'ALL',
    search?: string,
  ) {
    const trimmed = search?.trim().toLowerCase();

    const recipes = await this.prisma.publicRecipe.findMany({
      where: trimmed
        ? {
            OR: [
              { titleUz: { contains: trimmed, mode: 'insensitive' } },
              { titleRu: { contains: trimmed, mode: 'insensitive' } },
              { titleEn: { contains: trimmed, mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: {
        steps: { orderBy: { stepNumber: 'asc' } },
        errorReports: {
          where: {
            category: ErrorReportCategory.TRANSLATION_ERROR,
            status: { in: [ErrorReportStatus.PENDING, ErrorReportStatus.IN_REVIEW] },
          },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            description: true,
            status: true,
            createdAt: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const normalize = (v?: string | null) => (v || '').trim().toLowerCase();

    const evaluated = recipes.map((recipe) => {
      const totalSteps = recipe.steps.length;
      const uzTitleNorm = normalize(recipe.titleUz);
      const uzDescNorm = normalize(recipe.descriptionUz);

      const uzStepsOk = recipe.steps.filter((s) => Boolean(s.instructionUz?.trim())).length;
      const ruStepsOk = recipe.steps.filter((s) => {
        const ru = normalize(s.instructionRu);
        const uz = normalize(s.instructionUz);
        return Boolean(ru) && ru !== uz;
      }).length;
      const enStepsOk = recipe.steps.filter((s) => {
        const en = normalize(s.instructionEn);
        const uz = normalize(s.instructionUz);
        return Boolean(en) && en !== uz;
      }).length;

      const uzTitleOk = Boolean(uzTitleNorm);
      const uzDescOk = Boolean(uzDescNorm);
      const ruTitleOk = Boolean(normalize(recipe.titleRu)) && normalize(recipe.titleRu) !== uzTitleNorm;
      const ruDescOk =
        Boolean(normalize(recipe.descriptionRu)) &&
        (!uzDescNorm || normalize(recipe.descriptionRu) !== uzDescNorm);
      const enTitleOk = Boolean(normalize(recipe.titleEn)) && normalize(recipe.titleEn) !== uzTitleNorm;
      const enDescOk =
        Boolean(normalize(recipe.descriptionEn)) &&
        (!uzDescNorm || normalize(recipe.descriptionEn) !== uzDescNorm);

      const locales = {
        uz: {
          titleOk: uzTitleOk,
          descriptionOk: uzDescOk,
          stepsTranslated: uzStepsOk,
          totalSteps,
          isComplete: uzTitleOk && uzDescOk && uzStepsOk === totalSteps,
        },
        ru: {
          titleOk: ruTitleOk,
          descriptionOk: ruDescOk,
          stepsTranslated: ruStepsOk,
          totalSteps,
          isComplete: ruTitleOk && ruDescOk && ruStepsOk === totalSteps,
        },
        en: {
          titleOk: enTitleOk,
          descriptionOk: enDescOk,
          stepsTranslated: enStepsOk,
          totalSteps,
          isComplete: enTitleOk && enDescOk && enStepsOk === totalSteps,
        },
      };

      const openTranslationReportsCount = recipe.errorReports.length;
      const needsReview =
        !locales.uz.isComplete ||
        !locales.ru.isComplete ||
        !locales.en.isComplete ||
        openTranslationReportsCount > 0;

      return {
        id: recipe.id,
        status: recipe.status,
        cuisine: recipe.cuisine,
        updatedAt: recipe.updatedAt,
        titleUz: recipe.titleUz,
        titleRu: recipe.titleRu,
        titleEn: recipe.titleEn,
        descriptionUz: recipe.descriptionUz || '',
        descriptionRu: recipe.descriptionRu || '',
        descriptionEn: recipe.descriptionEn || '',
        steps: recipe.steps.map((s) => ({
          id: s.id,
          stepNumber: s.stepNumber,
          instructionUz: s.instructionUz,
          instructionRu: s.instructionRu,
          instructionEn: s.instructionEn,
        })),
        locales,
        needsReview,
        openTranslationReportsCount,
        openTranslationReports: recipe.errorReports,
      };
    });

    evaluated.sort((a, b) => {
      if (b.openTranslationReportsCount !== a.openTranslationReportsCount) {
        return b.openTranslationReportsCount - a.openTranslationReportsCount;
      }
      if (a.needsReview !== b.needsReview) {
        return a.needsReview ? -1 : 1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    const summary = {
      total: evaluated.length,
      needsReview: evaluated.filter((r) => r.needsReview).length,
      complete: evaluated.filter((r) => !r.needsReview).length,
      reported: evaluated.filter((r) => r.openTranslationReportsCount > 0).length,
    };

    const items = evaluated.filter((item) => {
      if (filter === 'NEEDS_REVIEW' && !item.needsReview) return false;
      if (filter === 'COMPLETE' && item.needsReview) return false;
      if (filter === 'REPORTED' && item.openTranslationReportsCount === 0) return false;

      if (localeFocus === 'UZ' && filter === 'NEEDS_REVIEW' && item.locales.uz.isComplete) {
        return false;
      }
      if (localeFocus === 'RU' && filter === 'NEEDS_REVIEW' && item.locales.ru.isComplete) {
        return false;
      }
      if (localeFocus === 'EN' && filter === 'NEEDS_REVIEW' && item.locales.en.isComplete) {
        return false;
      }
      return true;
    });

    return { summary, items };
  }

  async updateRecipeTranslations(
    adminUserId: string,
    recipeId: string,
    data: {
      titleUz: string;
      titleRu: string;
      titleEn: string;
      descriptionUz?: string | null;
      descriptionRu?: string | null;
      descriptionEn?: string | null;
      steps?: Array<{
        id: string;
        instructionUz: string;
        instructionRu: string;
        instructionEn: string;
      }>;
      resolveTranslationReports?: boolean;
    },
  ) {
    const existing = await this.prisma.publicRecipe.findUnique({
      where: { id: recipeId },
      include: { steps: true },
    });
    if (!existing) {
      throw new NotFoundException('Recipe not found');
    }

    if (!data.titleUz?.trim() || !data.titleRu?.trim() || !data.titleEn?.trim()) {
      throw new BadRequestException("Barcha 3 til (UZ, RU, EN) bo'yicha retsept nomi kiritilishi shart");
    }

    const existingStepIds = new Set(existing.steps.map((s) => s.id));

    await this.prisma.$transaction(async (tx) => {
      await tx.publicRecipe.update({
        where: { id: recipeId },
        data: {
          titleUz: data.titleUz.trim(),
          titleRu: data.titleRu.trim(),
          titleEn: data.titleEn.trim(),
          descriptionUz: data.descriptionUz?.trim() || null,
          descriptionRu: data.descriptionRu?.trim() || null,
          descriptionEn: data.descriptionEn?.trim() || null,
        },
      });

      if (Array.isArray(data.steps)) {
        for (const step of data.steps) {
          if (!step.id || !existingStepIds.has(step.id)) continue;
          await tx.recipeStep.update({
            where: { id: step.id },
            data: {
              instructionUz: (step.instructionUz || '').trim(),
              instructionRu: (step.instructionRu || '').trim(),
              instructionEn: (step.instructionEn || '').trim(),
            },
          });
        }
      }

      if (data.resolveTranslationReports) {
        await tx.errorReport.updateMany({
          where: {
            recipeId,
            category: ErrorReportCategory.TRANSLATION_ERROR,
            status: { in: [ErrorReportStatus.PENDING, ErrorReportStatus.IN_REVIEW] },
          },
          data: {
            status: ErrorReportStatus.RESOLVED,
            adminNotes: 'Tarjima moderatsiya sahifasi orqali tuzatildi',
          },
        });
      }
    });

    await this.prisma.auditLog.create({
      data: {
        adminUserId,
        action: 'RECIPE_TRANSLATIONS_UPDATED',
        entityType: 'PublicRecipe',
        entityId: recipeId,
        details: {
          resolvedReports: Boolean(data.resolveTranslationReports),
          updatedSteps: Array.isArray(data.steps) ? data.steps.length : 0,
        },
        ipAddress: '127.0.0.1',
      },
    });

    return { success: true, recipeId };
  }
}
