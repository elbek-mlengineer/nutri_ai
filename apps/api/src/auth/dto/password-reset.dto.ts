import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'user@example.com', description: 'Foydalanuvchi elektron pochtasi' })
  @IsEmail({}, { message: "Noto'g'ri email formati kiritildi" })
  @IsNotEmpty({ message: 'Email kiritilishi shart' })
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'Parolni tiklash tokeni' })
  @IsString({ message: "Token satr bo'lishi kerak" })
  @IsNotEmpty({ message: 'Tiklash tokeni kiritilishi shart' })
  token!: string;

  @ApiProperty({ example: 'NewStrongPass123!', description: 'Yangi parol (kamida 8 belgi)' })
  @IsString({ message: "Parol satr bo'lishi kerak" })
  @MinLength(8, { message: "Yangi parol kamida 8 ta belgidan iborat bo'lishi kerak" })
  @IsNotEmpty({ message: 'Yangi parol kiritilishi shart' })
  newPassword!: string;

  @ApiPropertyOptional({ example: 'NewStrongPass123!', description: 'Yangi parolni tasdiqlash' })
  @IsOptional()
  @IsString({ message: "Parolni tasdiqlash satr bo'lishi kerak" })
  confirmPassword?: string;
}
