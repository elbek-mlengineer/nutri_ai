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
import { AdminAuthGuard } from '../common/guards/admin-auth.guard.js';
import { UploadService, UploadedImageFile } from './upload.service.js';

@Controller('uploads')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  private buildPublicBaseUrl(req: Request): string {
    return (
      process.env.API_PUBLIC_URL ||
      `${req.protocol}://${req.get('host') || `localhost:${process.env.PORT || 4000}`}`
    );
  }

  @Post('image')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async uploadImage(
    @UploadedFile() file: UploadedImageFile,
    @Req() req: Request,
  ) {
    return this.uploadService.saveRecipeImage(file, this.buildPublicBaseUrl(req));
  }

  @Post('admin/image')
  @UseGuards(AdminAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async uploadAdminImage(
    @UploadedFile() file: UploadedImageFile,
    @Req() req: Request,
  ) {
    return this.uploadService.saveRecipeImage(file, this.buildPublicBaseUrl(req));
  }
}
