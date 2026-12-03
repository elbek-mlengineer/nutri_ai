import {
  Controller,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { UploadService, UploadedImageFile } from './upload.service.js';

@Controller('uploads')
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async uploadImage(
    @UploadedFile() file: UploadedImageFile,
    @Req() req: Request,
  ) {
    const publicBaseUrl =
      process.env.API_PUBLIC_URL ||
      `${req.protocol}://${req.get('host') || `localhost:${process.env.PORT || 4000}`}`;

    return this.uploadService.saveRecipeImage(file, publicBaseUrl);
  }
}
