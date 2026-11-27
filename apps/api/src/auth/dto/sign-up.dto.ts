import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SignUpDto as ISignUpDto } from '@recipe-finder/contracts';

export class SignUpDto implements ISignUpDto {
  @ApiProperty({ example: 'user@example.com', description: 'Foydalanuvchi elektron pochtasi' })
  @IsEmail({}, { message: "Noto'g'ri email formati kiritildi" })
  @IsNotEmpty({ message: 'Email kiritilishi shart' })
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!', description: 'Foydalanuvchi paroli (kamida 8 belgi)' })
  @IsString({ message: "Parol satr bo'lishi kerak" })
  @MinLength(8, { message: "Parol kamida 8 ta belgidan iborat bo'lishi kerak" })
  @IsNotEmpty({ message: 'Parol kiritilishi shart' })
  password!: string;

  @ApiProperty({ example: 'StrongPassword123!', description: 'Parolni tasdiqlash (password bilan bir xil bo‘lishi shart)' })
  @IsString({ message: "Parolni tasdiqlash satr bo'lishi kerak" })
  @IsNotEmpty({ message: 'Parolni tasdiqlash kiritilishi shart' })
  confirmPassword!: string;

  @ApiPropertyOptional({ example: 'Ali Valiyev', description: 'Foydalanuvchi ismi' })
  @IsOptional()
  @IsString({ message: "Foydalanuvchi ismi satr bo'lishi kerak" })
  @MinLength(2, { message: "Ism kamida 2 ta belgidan iborat bo'lishi kerak" })
  displayName?: string;
}
