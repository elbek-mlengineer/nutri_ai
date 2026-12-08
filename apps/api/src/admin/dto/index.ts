import {
  IsArray,
  IsBoolean,
  IsDefined,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AdminRole, CuisineType, Difficulty } from '@recipe-finder/contracts';

const toOptionalNumber = ({ value }: { value: unknown }) => {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isNaN(num) ? value : num;
};

export class AdminRecipeIngredientInputDto {
  @IsString()
  @IsNotEmpty()
  ingredientId!: string;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber({}, { message: "Masalliq miqdori raqam bo'lishi kerak" })
  amountNumeric?: number | null;

  @IsOptional()
  @IsString()
  amountDisplay?: string | null;

  @IsOptional()
  @IsString()
  unit?: string | null;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class AdminRecipeStepInputDto {
  @IsString()
  @IsNotEmpty({ message: "Bosqich matni (UZ) bo'sh bo'lishi mumkin emas" })
  instructionUz!: string;

  @IsOptional()
  @IsString()
  instructionRu?: string;

  @IsOptional()
  @IsString()
  instructionEn?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber({}, { message: "Bosqich davomiyligi raqam bo'lishi kerak" })
  @Min(0)
  durationMinutes?: number | null;
}

export class UpsertRecipeDto {
  @ApiProperty({ example: 'Toshkent Oshi' })
  @IsString()
  @IsNotEmpty({ message: 'titleUz kiritilishi shart' })
  titleUz!: string;

  @ApiPropertyOptional({ example: 'Ташкентский плов' })
  @IsOptional()
  @IsString()
  titleRu?: string;

  @ApiProperty({ example: 'Tashkent Plov' })
  @IsString()
  @IsNotEmpty({ message: 'titleEn kiritilishi shart' })
  titleEn!: string;

  @IsOptional()
  @IsString()
  slugUz?: string;

  @IsOptional()
  @IsString()
  slugRu?: string;

  @IsOptional()
  @IsString()
  slugEn?: string;

  @IsOptional()
  @IsString()
  descriptionUz?: string | null;

  @IsOptional()
  @IsString()
  descriptionRu?: string | null;

  @IsOptional()
  @IsString()
  descriptionEn?: string | null;

  @IsOptional()
  @IsEnum(CuisineType)
  cuisine?: CuisineType;

  @IsOptional()
  @IsEnum(Difficulty)
  difficulty?: Difficulty;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prepTimeMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  cookTimeMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  baseServings?: number;

  @IsOptional()
  @IsString()
  featuredImage?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdminRecipeIngredientInputDto)
  ingredients?: AdminRecipeIngredientInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AdminRecipeStepInputDto)
  steps?: AdminRecipeStepInputDto[];
}

export class CreateIngredientDto {
  @IsOptional()
  @IsString()
  slug?: string;

  @IsString()
  @IsNotEmpty({ message: 'Kategoriya tanlanishi shart' })
  categoryId!: string;

  @IsString()
  @IsNotEmpty({ message: 'nameUz kiritilishi shart' })
  nameUz!: string;

  @IsOptional()
  @IsString()
  nameRu?: string;

  @IsString()
  @IsNotEmpty({ message: 'nameEn kiritilishi shart' })
  nameEn!: string;

  @IsOptional()
  @IsBoolean()
  isStaple?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  aliases?: string[];
}

export class CreateAdminDto {
  @IsEmail({}, { message: "Noto'g'ri email formati" })
  @IsNotEmpty({ message: 'Email kiritilishi shart' })
  email!: string;

  @IsString()
  @MinLength(2, { message: "Ism kamida 2 ta belgidan iborat bo'lishi kerak" })
  @IsNotEmpty({ message: 'Ism kiritilishi shart' })
  displayName!: string;

  @IsString()
  @MinLength(8, { message: "Parol kamida 8 ta belgidan iborat bo'lishi kerak" })
  @IsNotEmpty({ message: 'Parol kiritilishi shart' })
  password!: string;

  @IsOptional()
  @IsEnum(AdminRole, { message: "Admin roli noto'g'ri" })
  role?: AdminRole;
}

export class UpdateAdminDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "Ism kamida 2 ta belgidan iborat bo'lishi kerak" })
  displayName?: string;

  @IsOptional()
  @IsEnum(AdminRole, { message: "Admin roli noto'g'ri" })
  role?: AdminRole;
}

export class ImportDatasetDto {
  @IsIn(['JSON', 'CSV'], { message: "Format faqat JSON yoki CSV bo'lishi mumkin" })
  format!: 'JSON' | 'CSV';

  @IsString()
  @IsNotEmpty({ message: 'Fayl nomi kiritilishi shart' })
  fileName!: string;

  @IsDefined({ message: "Import ma'lumotlari (data) bo'sh bo'lishi mumkin emas" })
  data!: any;
}

export class TranslationStepUpdateDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsString()
  instructionUz!: string;

  @IsString()
  instructionRu!: string;

  @IsString()
  instructionEn!: string;
}

export class UpdateRecipeTranslationsDto {
  @IsString()
  @IsNotEmpty({ message: 'titleUz kiritilishi shart' })
  titleUz!: string;

  @IsString()
  @IsNotEmpty({ message: 'titleRu kiritilishi shart' })
  titleRu!: string;

  @IsString()
  @IsNotEmpty({ message: 'titleEn kiritilishi shart' })
  titleEn!: string;

  @IsOptional()
  @IsString()
  descriptionUz?: string | null;

  @IsOptional()
  @IsString()
  descriptionRu?: string | null;

  @IsOptional()
  @IsString()
  descriptionEn?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TranslationStepUpdateDto)
  steps?: TranslationStepUpdateDto[];

  @IsOptional()
  @IsBoolean()
  resolveTranslationReports?: boolean;
}
