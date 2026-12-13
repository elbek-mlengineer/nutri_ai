import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  DetectIngredientsResponseDto,
  DetectedIngredientItemDto,
  IngredientCategoryDto,
  IngredientDto,
  IngredientStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';

@Injectable()
export class IngredientService {
  constructor(private readonly prisma: PrismaService) {}

  async searchIngredients(query?: string, categoryId?: string): Promise<IngredientDto[]> {
    const trimmed = query?.trim().toLowerCase();

    const ingredients = await this.prisma.ingredient.findMany({
      where: {
        status: IngredientStatus.APPROVED,
        ...(categoryId ? { categoryId } : {}),
        ...(trimmed
          ? {
              OR: [
                { nameUz: { contains: trimmed, mode: 'insensitive' } },
                { nameRu: { contains: trimmed, mode: 'insensitive' } },
                { nameEn: { contains: trimmed, mode: 'insensitive' } },
                { aliases: { some: { alias: { contains: trimmed, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        aliases: true,
      },
      orderBy: [{ isStaple: 'desc' }, { nameUz: 'asc' }],
    });

    return ingredients.map((ing) => ({
      id: ing.id,
      slug: ing.slug,
      categoryId: ing.categoryId,
      category: ing.category,
      nameUz: ing.nameUz,
      nameRu: ing.nameRu,
      nameEn: ing.nameEn,
      isStaple: ing.isStaple,
      status: ing.status as IngredientStatus,
      aliases: ing.aliases,
    }));
  }

  async getCategories(): Promise<IngredientCategoryDto[]> {
    return this.prisma.ingredientCategory.findMany({
      orderBy: { displayOrder: 'asc' },
    });
  }

  async getPopularStaples(): Promise<IngredientDto[]> {
    const ingredients = await this.prisma.ingredient.findMany({
      where: {
        status: IngredientStatus.APPROVED,
        isStaple: true,
      },
      include: { category: true },
      take: 12,
    });

    return ingredients.map((ing) => ({
      id: ing.id,
      slug: ing.slug,
      categoryId: ing.categoryId,
      category: ing.category,
      nameUz: ing.nameUz,
      nameRu: ing.nameRu,
      nameEn: ing.nameEn,
      isStaple: ing.isStaple,
      status: ing.status as IngredientStatus,
    }));
  }

  async submitSuggestion(
    userId: string | undefined,
    suggestedName: string,
    categoryGuess?: string,
    notes?: string,
  ): Promise<any> {
    if (!suggestedName?.trim()) {
      throw new BadRequestException('Suggested ingredient name is required');
    }

    return this.prisma.ingredientSuggestion.create({
      data: {
        userId,
        suggestedName: suggestedName.trim(),
        categoryGuess,
        notes,
        status: SuggestionStatus.PENDING,
      },
    });
  }

  async getMySuggestions(userId: string): Promise<any[]> {
    return this.prisma.ingredientSuggestion.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async detectIngredientsFromImage(file?: {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
    size: number;
  }): Promise<DetectIngredientsResponseDto> {
    if (!file || !file.buffer?.length) {
      throw new BadRequestException('Image file is required');
    }
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Only image files (JPG, PNG, WebP) are supported');
    }

    const baseUrl = (
      process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000'
    ).replace(/\/+$/, '');

    const form = new FormData();
    const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimetype });
    form.append('file', blob, file.originalname || 'photo.jpg');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90000);

    let mlData: {
      modelName: string;
      inferenceMs: number;
      detectedSlugs: string[];
      detections: {
        slug: string;
        label: string;
        confidence: number;
        bbox: number[];
      }[];
    };

    try {
      const res = await fetch(`${baseUrl}/detect`, {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new ServiceUnavailableException(
          text || `ML vision service responded with status ${res.status}`,
        );
      }

      mlData = (await res.json()) as typeof mlData;
    } catch (err) {
      if (err instanceof ServiceUnavailableException) {
        throw err;
      }
      throw new ServiceUnavailableException(
        'YOLO vision service is offline or busy. Make sure the ML service (port 8000) is running.',
      );
    } finally {
      clearTimeout(timer);
    }

    const slugs = Array.from(new Set(mlData.detectedSlugs || []));
    if (slugs.length === 0) {
      return {
        modelName: mlData.modelName || 'yolo',
        inferenceMs: mlData.inferenceMs || 0,
        detectedIngredients: [],
        unmappedSlugs: [],
      };
    }

    const dbIngredients = await this.prisma.ingredient.findMany({
      where: {
        slug: { in: slugs },
        status: IngredientStatus.APPROVED,
      },
      include: {
        category: true,
        aliases: true,
      },
    });

    const bySlug = new Map<string, IngredientDto>();
    for (const ing of dbIngredients) {
      bySlug.set(ing.slug, {
        id: ing.id,
        slug: ing.slug,
        categoryId: ing.categoryId,
        category: ing.category,
        nameUz: ing.nameUz,
        nameRu: ing.nameRu,
        nameEn: ing.nameEn,
        isStaple: ing.isStaple,
        status: ing.status as IngredientStatus,
        aliases: ing.aliases,
      });
    }

    const seenIngredientIds = new Set<string>();
    const detectedIngredients: DetectedIngredientItemDto[] = [];
    const unmappedSet = new Set<string>();

    for (const det of mlData.detections || []) {
      const matched = bySlug.get(det.slug);
      if (!matched) {
        unmappedSet.add(det.slug);
        continue;
      }
      if (seenIngredientIds.has(matched.id)) {
        continue;
      }
      seenIngredientIds.add(matched.id);
      detectedIngredients.push({
        ingredient: matched,
        confidence: det.confidence,
        label: det.label,
        bbox: det.bbox,
      });
    }

    return {
      modelName: mlData.modelName,
      inferenceMs: mlData.inferenceMs,
      detectedIngredients,
      unmappedSlugs: Array.from(unmappedSet),
    };
  }
}
