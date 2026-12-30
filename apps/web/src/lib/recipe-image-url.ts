/** Resolve curated recipe images against the configured API origin without persisting deployment URLs. */
const MANAGED_RECIPE_IMAGE = /^\/uploads\/recipes\/generated\/[a-z0-9][a-z0-9-]*\.(?:jpe?g|png|webp)$/;

export function isManagedRecipeImagePath(value?: string | null): boolean {
  return typeof value === 'string' && MANAGED_RECIPE_IMAGE.test(value.trim());
}

export function resolveRecipeImageUrl(value?: string | null, configuredApiUrl = import.meta.env.VITE_API_URL || ''): string | undefined {
  if (!value) return undefined;
  if (!isManagedRecipeImagePath(value)) return value;
  const apiBase = configuredApiUrl.trim().replace(/\/+$/, '') || 'http://localhost:4000/api/v1';
  const apiOrigin = apiBase.replace(/\/api\/v1$/, '');
  return apiOrigin + value.trim();
}
