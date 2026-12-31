// ==========================================
// RECIPE FINDER — SHARED CONTRACTS & SCHEMAS
// ==========================================

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  DEACTIVATED = 'DEACTIVATED',
  DELETED = 'DELETED',
}

export enum AuthProvider {
  GOOGLE = 'GOOGLE',
  TELEGRAM = 'TELEGRAM',
  LOCAL = 'LOCAL',
}

export enum Locale {
  UZ = 'UZ',
  RU = 'RU',
  EN = 'EN',
}

export enum Theme {
  LIGHT = 'LIGHT',
  DARK = 'DARK',
  SYSTEM = 'SYSTEM',
}

export enum AdminRole {
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum CuisineType {
  UZBEK = 'UZBEK',
  INTERNATIONAL = 'INTERNATIONAL',
}

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export enum RecipeStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export enum PrivateRecipeStatus {
  DRAFT = 'DRAFT',
  READY = 'READY',
}

export enum CookingSessionStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

export enum IngredientStatus {
  APPROVED = 'APPROVED',
  PENDING_REVIEW = 'PENDING_REVIEW',
  ARCHIVED = 'ARCHIVED',
}

export enum SuggestionStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  MERGED_AS_SYNONYM = 'MERGED_AS_SYNONYM',
  REJECTED = 'REJECTED',
}

export enum ErrorReportCategory {
  INGREDIENT_ISSUE = 'INGREDIENT_ISSUE',
  STEP_INSTRUCTION = 'STEP_INSTRUCTION',
  TRANSLATION_ERROR = 'TRANSLATION_ERROR',
  MEDIA_ISSUE = 'MEDIA_ISSUE',
  MATCHING_BUG = 'MATCHING_BUG',
  OTHER = 'OTHER',
}

export enum ErrorReportStatus {
  PENDING = 'PENDING',
  IN_REVIEW = 'IN_REVIEW',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
}

export enum MatchType {
  FULL_MATCH = 'FULL_MATCH',
  PARTIAL_MATCH = 'PARTIAL_MATCH',
}

export enum SortOption {
  SMART = 'SMART',
  RELEVANCE = 'RELEVANCE',
  RATING = 'RATING',
  TIME = 'TIME',
}

export enum NotificationCategory {
  INGREDIENT_SUGGESTION = 'INGREDIENT_SUGGESTION',
  ERROR_REPORT = 'ERROR_REPORT',
  SECURITY_EVENT = 'SECURITY_EVENT',
}

// ------------------------------------------
// INGREDIENTS
// ------------------------------------------

export interface IngredientCategoryDto {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  displayOrder: number;
}

export interface IngredientAliasDto {
  id: string;
  ingredientId: string;
  alias: string;
  locale: string;
}

export interface IngredientDto {
  id: string;
  slug: string;
  categoryId: string;
  category?: IngredientCategoryDto;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  isStaple: boolean;
  status: IngredientStatus;
  aliases?: IngredientAliasDto[];
}

export interface DetectedIngredientItemDto {
  ingredient: IngredientDto;
  confidence: number;
  label: string;
  bbox: number[];
}

export interface DetectIngredientsResponseDto {
  modelName: string;
  inferenceMs: number;
  detectedIngredients: DetectedIngredientItemDto[];
  unmappedSlugs: string[];
}

export interface IngredientSuggestionDto {
  id: string;
  userId?: string;
  suggestedName: string;
  categoryGuess?: string;
  notes?: string;
  status: SuggestionStatus;
  targetIngredientId?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

// ------------------------------------------
// RECIPES & MATCHING
// ------------------------------------------

export interface RecipeIngredientDto {
  id: string;
  ingredientId: string;
  ingredientNameUz: string;
  ingredientNameRu: string;
  ingredientNameEn: string;
  amountNumeric?: number | null;
  amountDisplay?: string | null;
  unit?: string | null;
  isRequired: boolean;
  isPrimary: boolean;
  notes?: string | null;
  displayOrder: number;
}

export interface RecipeStepDto {
  id: string;
  stepNumber: number;
  instructionUz: string;
  instructionRu: string;
  instructionEn: string;
  imageUrl?: string | null;
  durationMinutes?: number | null;
}

export interface RecipeCardDto {
  id: string;
  slugUz: string;
  slugRu: string;
  slugEn: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  descriptionUz?: string;
  descriptionRu?: string;
  descriptionEn?: string;
  cuisine: CuisineType;
  difficulty: Difficulty;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  totalTimeMinutes: number;
  featuredImage?: string | null;
  averageRating: number;
  ratingCount: number;
  isFavorited?: boolean;
  userRating?: number | null;
  
  // Matching specific fields
  matchType?: MatchType;
  matchedRequiredCount?: number;
  totalRequiredCount?: number;
  matchedPrimaryCount?: number;
  totalPrimaryCount?: number;
  missingRequiredCount?: number;
  matchedIngredientNames?: {
    uz: string;
    ru: string;
    en: string;
    isPrimary: boolean;
    isRequired?: boolean;
  }[];
  missingIngredientIds?: string[];
  missingIngredientNames?: {
    uz: string;
    ru: string;
    en: string;
  }[];
  smartScore?: number;
  mlScore?: number;
  mlSubstitutions?: {
    missing: string;
    substitute: string;
    category: string;
  }[];
}

export interface RecipeDetailDto extends RecipeCardDto {
  baseServings: number;
  ingredients: RecipeIngredientDto[];
  steps: RecipeStepDto[];
  createdAt: string;
  updatedAt: string;
}

export interface RecipeMatchRequestDto {
  ingredientIds: string[];
  filters?: {
    matchType?: 'ALL' | 'FULL' | 'PARTIAL';
    cuisine?: 'ALL' | CuisineType;
    maxTimeMinutes?: number;
    difficulty?: Difficulty;
  };
  sort?: SortOption;
  page?: number;
  limit?: number;
}

export interface RecipeMatchResponseDto {
  fullMatches: {
    items: RecipeCardDto[];
    total: number;
  };
  partialMatches: {
    items: RecipeCardDto[];
    total: number;
  };
  pagination: {
    page: number;
    limit: number;
  };
}

// ------------------------------------------
// COOKING SESSIONS & TIMERS
// ------------------------------------------

export interface CookingSessionDto {
  id: string;
  userId: string;
  recipeId: string;
  recipeTitle?: string;
  recipeImage?: string;
  servings: number;
  currentStep: number;
  completedSteps: number[];
  status: CookingSessionStatus;
  timerDeadline?: string | null;
  timerDurationSeconds?: number | null;
  timerRemainingSeconds?: number | null;
  timerIsRunning: boolean;
  lastActivityAt: string;
  createdAt: string;
  completedAt?: string | null;
}

export interface TimerActionRequestDto {
  action: 'start' | 'pause' | 'reset' | 'adjust';
  durationSeconds?: number;
  remainingSeconds?: number;
}

// ------------------------------------------
// MY RECIPES (PRIVATE RECIPES)
// ------------------------------------------

export interface PrivateRecipeIngredientInput {
  name: string;
  amount: string;
  unit: string;
  displayOrder: number;
}

export interface PrivateRecipeStepInput {
  stepNumber: number;
  instruction: string;
  durationMinutes?: number | null;
}

export interface PrivateRecipeDto {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  prepTimeMinutes?: number | null;
  cookTimeMinutes?: number | null;
  servings: number;
  difficulty?: Difficulty | null;
  status: PrivateRecipeStatus;
  revision: number;
  imageUrl?: string | null;
  ingredients: PrivateRecipeIngredientInput[];
  steps: PrivateRecipeStepInput[];
  createdAt: string;
  updatedAt: string;
}

export interface PrivateRecipeInputDto {
  title: string;
  description?: string;
  prepTimeMinutes?: number;
  cookTimeMinutes?: number;
  servings?: number;
  difficulty?: Difficulty;
  status?: PrivateRecipeStatus;
  revision?: number;
  imageUrl?: string;
  ingredients?: PrivateRecipeIngredientInput[];
  steps?: PrivateRecipeStepInput[];
}

// ------------------------------------------
// USER, AUTH & SESSIONS
// ------------------------------------------

export interface UserPreferenceDto {
  language: Locale;
  theme: Theme;
  historyEnabled: boolean;
  notifySuggestions: boolean;
  notifyReports: boolean;
  notifySecurity: boolean;
}

export interface UserDto {
  id: string;
  email?: string | null;
  phoneNumber?: string | null;
  displayName: string;
  avatarUrl?: string | null;
  status: UserStatus;
  preferences?: UserPreferenceDto;
  identities?: {
    id: string;
    provider: AuthProvider;
    providerUserId: string;
    providerEmail?: string | null;
  }[];
  createdAt: string;
}

export interface UserSessionDto {
  id: string;
  ipAddress: string;
  userAgent: string;
  deviceInfo: string;
  lastActivityAt: string;
  isCurrent: boolean;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken?: string;
  user: UserDto;
}

export interface SignUpDto {
  email: string;
  password: string;
  confirmPassword: string;
  displayName?: string;
}

export interface SignInDto {
  email: string;
  password: string;
}

export interface PresetAvatar {
  id: string;
  labelUz: string;
  labelRu: string;
  labelEn: string;
  url: string;
}

export const PRESET_AVATARS: readonly PresetAvatar[] = [
  {
    id: 'chef-ali',
    labelUz: 'Oshpaz Ali',
    labelRu: 'Шеф Али',
    labelEn: 'Chef Ali',
    url: '/avatars/chef-ali.jpg',
  },
  {
    id: 'chef-laylo',
    labelUz: 'Oshpaz Laylo',
    labelRu: 'Шеф Лайло',
    labelEn: 'Chef Laylo',
    url: '/avatars/chef-laylo.jpg',
  },
  {
    id: 'chef-jasur',
    labelUz: 'Oshpaz Jasur',
    labelRu: 'Шеф Жасур',
    labelEn: 'Chef Jasur',
    url: '/avatars/chef-jasur.jpg',
  },
  {
    id: 'chef-madina',
    labelUz: 'Oshpaz Madina',
    labelRu: 'Шеф Мадина',
    labelEn: 'Chef Madina',
    url: '/avatars/chef-madina.jpg',
  },
  {
    id: 'chef-timur',
    labelUz: 'Oshpaz Timur',
    labelRu: 'Шеф Тимур',
    labelEn: 'Chef Timur',
    url: '/avatars/chef-timur.jpg',
  },
  {
    id: 'chef-aziza',
    labelUz: 'Oshpaz Aziza',
    labelRu: 'Шеф Азиза',
    labelEn: 'Chef Aziza',
    url: '/avatars/chef-aziza.jpg',
  },
] as const;

export function getDefaultPresetAvatar(seed: string): string {
  const input = (seed || 'chef').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return PRESET_AVATARS[hash % PRESET_AVATARS.length].url;
}

export function resolveUserAvatarUrl(
  avatarUrl: string | null | undefined,
  fallbackSeed: string,
): string {
  const trimmed = avatarUrl?.trim();
  if (!trimmed) {
    return getDefaultPresetAvatar(fallbackSeed);
  }
  // Seamlessly upgrade legacy DiceBear avatar URLs to local 3D studio avatars
  if (trimmed.includes('dicebear.com')) {
    const matchedPreset = PRESET_AVATARS.find((p) => trimmed.includes(p.id));
    return matchedPreset ? matchedPreset.url : getDefaultPresetAvatar(fallbackSeed);
  }
  return trimmed;
}

// ------------------------------------------
// ADMIN & AUDIT
// ------------------------------------------

export interface AdminUserDto {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  lastLoginAt?: string | null;
}

export interface AdminMetricsDto {
  totalRecipes: number;
  publishedRecipes: number;
  draftRecipes: number;
  totalIngredients: number;
  pendingSuggestions: number;
  pendingReports: number;
  totalUsers: number;
}

export interface ErrorReportDto {
  id: string;
  userId?: string | null;
  recipeId?: string | null;
  recipeTitle?: string | null;
  category: ErrorReportCategory;
  description: string;
  status: ErrorReportStatus;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationDto {
  id: string;
  category: NotificationCategory;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  bodyUz: string;
  bodyRu: string;
  bodyEn: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  createdAt: string;
}

export * from './ingredient-search.js';
