import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Locale, Theme } from '@recipe-finder/contracts';

export class UpdatePreferencesDto {
  @ApiPropertyOptional({ enum: Locale, example: Locale.UZ })
  @IsOptional()
  @IsEnum(Locale, { message: "Til noto'g'ri ko'rsatilgan (UZ, RU yoki EN)" })
  language?: Locale;

  @ApiPropertyOptional({ enum: Theme, example: Theme.SYSTEM })
  @IsOptional()
  @IsEnum(Theme, { message: "Mavzu noto'g'ri ko'rsatilgan (LIGHT, DARK yoki SYSTEM)" })
  theme?: Theme;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: "historyEnabled mantiqiy (boolean) bo'lishi kerak" })
  historyEnabled?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: "notifySuggestions mantiqiy (boolean) bo'lishi kerak" })
  notifySuggestions?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: "notifyReports mantiqiy (boolean) bo'lishi kerak" })
  notifyReports?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: "notifySecurity mantiqiy (boolean) bo'lishi kerak" })
  notifySecurity?: boolean;
}
