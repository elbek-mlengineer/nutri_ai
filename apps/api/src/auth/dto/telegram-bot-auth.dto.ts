import { IsNotEmpty, IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PollTelegramBotAuthDto {
  @ApiProperty({
    example: '9f86d081884c7d659a2feaa0c55ad015',
    description: 'Telegram bot kirish jarayoni uchun berilgan bir martalik kod',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-f0-9]{32}$/i, { message: "Noto'g'ri Telegram kirish kodi formati" })
  code!: string;
}
