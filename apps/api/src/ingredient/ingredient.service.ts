import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  createIngredientSearchIndex,
  DetectIngredientsResponseDto,
  DetectedIngredientItemDto,
  IngredientCategoryDto,
  IngredientDto,
  IngredientSearchIndex,
  IngredientStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';

@Injectable()
export class IngredientService {
  private static readonly CATALOG_CACHE_TTL_MS = 60_000;
  private allIngredientsCache: {
    expiresAt: number;
    data: IngredientDto[];
    index: IngredientSearchIndex<IngredientDto>;
  } | null = null;
  private categoriesCache: { expiresAt: number; data: IngredientCategoryDto[] } | null = null;
  private popularCache: { expiresAt: number; data: IngredientDto[] } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  private isCacheEnabled(): boolean {
    return process.env.NODE_ENV !== 'test' && !process.env.VITEST;
  }

  private async getApprovedCatalog(): Promise<{
    data: IngredientDto[];
    index: IngredientSearchIndex<IngredientDto>;
  }> {
    if (
      this.isCacheEnabled() &&
      this.allIngredientsCache &&
      Date.now() < this.allIngredientsCache.expiresAt
    ) {
      return {
        data: this.allIngredientsCache.data,
        index: this.allIngredientsCache.index,
      };
    }

    const ingredients = await this.prisma.ingredient.findMany({
      where: {
        status: IngredientStatus.APPROVED,
      },
      include: {
        category: true,
        aliases: true,
      },
      orderBy: [{ isStaple: 'desc' }, { nameUz: 'asc' }],
    });

    const mapped: IngredientDto[] = ingredients.map((ing) => ({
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

    const index = createIngredientSearchIndex(mapped);

    if (this.isCacheEnabled()) {
      this.allIngredientsCache = {
        expiresAt: Date.now() + IngredientService.CATALOG_CACHE_TTL_MS,
        data: mapped,
        index,
      };
    }

    return { data: mapped, index };
  }

  async searchIngredients(query?: string, categoryId?: string): Promise<IngredientDto[]> {
    const trimmed = query?.trim();
    const { data, index } = await this.getApprovedCatalog();

    if (!trimmed) {
      return categoryId ? data.filter((ing) => ing.categoryId === categoryId) : data;
    }

    return index.search(trimmed, { categoryId: categoryId || null }).items;
  }

  async getCategories(): Promise<IngredientCategoryDto[]> {
    if (
      this.isCacheEnabled() &&
      this.categoriesCache &&
      Date.now() < this.categoriesCache.expiresAt
    ) {
      return this.categoriesCache.data;
    }
    const data = await this.prisma.ingredientCategory.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    if (this.isCacheEnabled()) {
      this.categoriesCache = {
        expiresAt: Date.now() + IngredientService.CATALOG_CACHE_TTL_MS,
        data,
      };
    }
    return data;
  }

  async getPopularStaples(): Promise<IngredientDto[]> {
    if (
      this.isCacheEnabled() &&
      this.popularCache &&
      Date.now() < this.popularCache.expiresAt
    ) {
      return this.popularCache.data;
    }
    const ingredients = await this.prisma.ingredient.findMany({
      where: {
        status: IngredientStatus.APPROVED,
        isStaple: true,
      },
      include: { category: true },
      take: 12,
    });

    const mapped = ingredients.map((ing) => ({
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

    if (this.isCacheEnabled()) {
      this.popularCache = {
        expiresAt: Date.now() + IngredientService.CATALOG_CACHE_TTL_MS,
        data: mapped,
      };
    }

    return mapped;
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
    const timer = setTimeout(() => controller.abort(), 120000);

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
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      console.error('[IngredientService.detectIngredientsFromImage] ML call failed:', err);
      throw new ServiceUnavailableException(
        isTimeout
          ? 'YOLO vision service timed out while analyzing the image. Please try again.'
          : 'YOLO vision service is offline or busy. Make sure the ML service (port 8000) is running.',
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
