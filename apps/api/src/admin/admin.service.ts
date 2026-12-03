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
