import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SignInDto as ISignInDto } from '@recipe-finder/contracts';

export class SignInDto implements ISignInDto {
  @ApiProperty({ example: 'user@example.com', description: 'Foydalanuvchi elektron pochtasi' })
  @IsEmail({}, { message: "Noto'g'ri email formati kiritildi" })
  @IsNotEmpty({ message: 'Email kiritilishi shart' })
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!', description: 'Foydalanuvchi paroli' })
  @IsString({ message: "Parol satr bo'lishi kerak" })
  @IsNotEmpty({ message: 'Parol kiritilishi shart' })
  password!: string;
}
