import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GoogleLoginDto {
  @ApiProperty({
    example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Ij...',
    description: 'Google Identity Services (Web) yoki Google Sign-In (Android/iOS) tomonidan berilgan ID token',
  })
  @IsString({ message: "Google ID token satr bo'lishi kerak" })
  @IsNotEmpty({ message: 'Google ID token kiritilishi shart' })
  idToken!: string;
}
