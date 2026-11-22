import {
  Controller,
  Post,
  Body,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { OptionalJwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';
import { ErrorReportCategory, ErrorReportStatus } from '@recipe-finder/contracts';

@Controller('error-reports')
export class ErrorReportController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  async submitReport(
    @CurrentUser() user: any,
    @Body('recipeId') recipeId?: string,
    @Body('category') category?: ErrorReportCategory,
    @Body('description') description?: string,
  ) {
    if (!description?.trim()) {
      throw new BadRequestException('Report description is required');
    }

    const report = await this.prisma.errorReport.create({
      data: {
        userId: user?.userId || null,
        recipeId: recipeId || null,
        category: category || ErrorReportCategory.OTHER,
        description: description.trim(),
        status: ErrorReportStatus.PENDING,
      },
    });

    return { success: true, reportId: report.id };
  }
}
