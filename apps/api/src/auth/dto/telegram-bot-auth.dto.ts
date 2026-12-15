import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PollTelegramBotAuthDto {
  @ApiProperty({
    example: '9f86d081884c7d659a2feaa0c55ad015',
    description: 'Telegram bot kirish jarayoni uchun berilgan sessiya kodi',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-f0-9]{32}$/i, { message: "Noto'g'ri Telegram kirish kodi formati" })
  code!: string;
}

export class VerifyTelegramOtpDto {
  @ApiProperty({
    example: '482913',
    description: 'Telegram bot yuborgan 6 xonali tasdiqlash kodi',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: "Tasdiqlash kodi 6 ta raqamdan iborat bo'lishi kerak" })
  otpCode!: string;

  @ApiPropertyOptional({
    example: '9f86d081884c7d659a2feaa0c55ad015',
    description: 'Ixtiyoriy sessiya kodi',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{32}$/i, { message: "Noto'g'ri sessiya kodi formati" })
  sessionCode?: string;
}

export class VerifyTelegramMagicLinkDto {
  @ApiProperty({
    example: 'a3f0...64hex',
    description: 'Telegram bot yuborgan bir martalik avtomatik kirish tokeni',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-f0-9]{32,128}$/i, { message: "Noto'g'ri kirish havolasi tokeni" })
  token!: string;
}
