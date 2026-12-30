export interface MlSubstitutionDto {
  missing: string;
  substitute: string;
  category: string;
}

export interface MlRankedRecipe {
  recipeId: string;
  mlScore: number;
  rawScore: number;
  matchedSlugs?: string[];
  matchedPrimarySlugs?: string[];
  substitutions: MlSubstitutionDto[];
}

export interface MlCandidateRecipe {
  id: string;
  titleUz: string;
  titleEn: string;
  cuisine: string;
  difficulty: string;
  totalTimeMinutes: number;
  ingredients: {
    slug: string;
    category: string;
    isPrimary: boolean;
    isRequired: boolean;
    isStaple: boolean;
  }[];
}

export interface MlPredictResponse {
  modelVersion: string;
  totalEvaluated: number;
  results: MlRankedRecipe[];
}

/**
 * Calls the local Python FastAPI LightGBM ML service (/predict).
 * Returns null gracefully if the ML service is disabled, unreachable, or times out,
 * allowing MatchingService to seamlessly fall back to deterministic rule-based scoring.
 */
export async function fetchMlRankings(
  ingredientSlugs: string[],
  recipes: MlCandidateRecipe[],
  options?: { baseUrl?: string; timeoutMs?: number },
): Promise<Map<string, MlRankedRecipe> | null> {
  if (process.env.ML_SERVICE_ENABLED === 'false') {
    return null;
  }
  if (!ingredientSlugs.length || !recipes.length) {
    return null;
  }

  const baseUrl = (
    options?.baseUrl ||
    process.env.ML_SERVICE_URL ||
    'http://127.0.0.1:8000'
  ).replace(/\/+$/, '');
  const timeoutMs = options?.timeoutMs ?? 1500;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ingredientSlugs,
        recipes,
        minScore: 0.0,
        limit: Math.max(recipes.length, 50),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as MlPredictResponse;
    const map = new Map<string, MlRankedRecipe>();
    for (const item of data.results || []) {
      map.set(item.recipeId, item);
    }
    return map;
  } catch {
    // Graceful fallback to rule-based engine when ML service is offline
    return null;
  } finally {
    clearTimeout(timer);
  }
}
