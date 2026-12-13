import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AdminService } from './admin.service.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminAuthGuard, CurrentAdmin } from '../common/guards/admin-auth.guard.js';
import { Request } from 'express';
import {
  ErrorReportStatus,
  RecipeStatus,
  SuggestionStatus,
} from '@recipe-finder/contracts';
import {
  CreateAdminDto,
  CreateIngredientDto,
  ImportDatasetDto,
  UpdateAdminDto,
  UpdateRecipeTranslationsDto,
  UpsertRecipeDto,
} from './dto/index.js';

@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminAuthService: AdminAuthService,
  ) {}

  // ----------------------------------------
  // AUTHENTICATION
  // ----------------------------------------

  @Post('auth/login')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  async login(
    @Body('email') email: string,
    @Body('password') password: string,
    @Req() req: Request,
  ) {
    const ip = req.ip || '127.0.0.1';
    return this.adminAuthService.login(email, password, ip);
  }

  @Post('auth/forgot-password')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  async forgotPassword(@Body('email') email: string) {
    return this.adminAuthService.forgotPassword(email);
  }

  @Post('auth/reset-password')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  async resetPassword(
    @Body('token') token: string,
    @Body('newPassword') newPassword: string,
  ) {
    return this.adminAuthService.resetPassword(token, newPassword);
  }

  @Get('auth/me')
  @UseGuards(AdminAuthGuard)
  async getMe(@CurrentAdmin() admin: any) {
    return this.adminService.getCurrentAdmin(admin.adminId);
  }

  // ----------------------------------------
  // DASHBOARD & METRICS
  // ----------------------------------------

  @Get('dashboard')
  @UseGuards(AdminAuthGuard)
  async getDashboard() {
    return this.adminService.getDashboardMetrics();
  }

  // ----------------------------------------
  // RECIPES
  // ----------------------------------------

  @Get('recipes')
  @UseGuards(AdminAuthGuard)
  async listRecipes(
    @Query('status') status?: RecipeStatus,
    @Query('search') search?: string,
  ) {
    return this.adminService.listRecipes(status, search);
  }

  @Post('recipes')
  @UseGuards(AdminAuthGuard)
  async createRecipe(@CurrentAdmin() admin: any, @Body() data: UpsertRecipeDto) {
    return this.adminService.createRecipe(admin.adminId, data);
  }

  @Put('recipes/:id')
  @UseGuards(AdminAuthGuard)
  async updateRecipe(
    @CurrentAdmin() admin: any,
    @Param('id') id: string,
    @Body() data: UpsertRecipeDto,
  ) {
    return this.adminService.updateRecipe(admin.adminId, id, data);
  }

  @Delete('recipes/:id')
  @UseGuards(AdminAuthGuard)
  async deleteRecipe(@CurrentAdmin() admin: any, @Param('id') id: string) {
    return this.adminService.deleteRecipe(admin.adminId, id);
  }

  @Post('recipes/:id/publish')
  @UseGuards(AdminAuthGuard)
  async publishRecipe(@CurrentAdmin() admin: any, @Param('id') id: string) {
    return this.adminService.publishRecipe(admin.adminId, id);
  }

  @Post('recipes/:id/archive')
  @UseGuards(AdminAuthGuard)
  async archiveRecipe(@CurrentAdmin() admin: any, @Param('id') id: string) {
    return this.adminService.archiveRecipe(admin.adminId, id);
  }

  // ----------------------------------------
  // INGREDIENTS
  // ----------------------------------------

  @Get('ingredients')
  @UseGuards(AdminAuthGuard)
  async listIngredients() {
    return this.adminService.listIngredients();
  }

  @Post('ingredients')
  @UseGuards(AdminAuthGuard)
  async createIngredient(@CurrentAdmin() admin: any, @Body() data: CreateIngredientDto) {
    return this.adminService.createIngredient(admin.adminId, data);
  }

  // ----------------------------------------
  // SUGGESTIONS
  // ----------------------------------------

  @Get('suggestions')
  @UseGuards(AdminAuthGuard)
  async listSuggestions(@Query('status') status?: SuggestionStatus) {
    return this.adminService.listSuggestions(status);
  }

  @Post('suggestions/:id/moderate')
  @UseGuards(AdminAuthGuard)
  async moderateSuggestion(
    @CurrentAdmin() admin: any,
    @Param('id') id: string,
    @Body('action') action: SuggestionStatus,
    @Body('targetIngredientId') targetIngredientId?: string,
    @Body('adminNotes') adminNotes?: string,
  ) {
    return this.adminService.moderateSuggestion(
      admin.adminId,
      id,
      action,
      targetIngredientId,
      adminNotes,
    );
  }

  // ----------------------------------------
  // ERROR REPORTS
  // ----------------------------------------

  @Get('reports')
  @UseGuards(AdminAuthGuard)
  async listReports(@Query('status') status?: ErrorReportStatus) {
    return this.adminService.listReports(status);
  }

  @Patch('reports/:id')
  @UseGuards(AdminAuthGuard)
  async updateReport(
    @CurrentAdmin() admin: any,
    @Param('id') id: string,
    @Body('status') status: ErrorReportStatus,
    @Body('adminNotes') adminNotes?: string,
  ) {
    return this.adminService.updateReportStatus(admin.adminId, id, status, adminNotes);
  }

  // ----------------------------------------
  // DATASET IMPORT
  // ----------------------------------------

  @Post('imports')
  @UseGuards(AdminAuthGuard)
  async importDataset(
    @CurrentAdmin() admin: any,
    @Body() dto: ImportDatasetDto,
  ) {
    return this.adminService.importDataset(admin.adminId, dto.format, dto.fileName, dto.data);
  }

  // ----------------------------------------
  // AUDIT & USERS
  // ----------------------------------------

  @Get('audit-logs')
  @UseGuards(AdminAuthGuard)
  async getAuditLogs() {
    return this.adminService.getAuditLogs();
  }

  @Get('users')
  @UseGuards(AdminAuthGuard)
  async listUsers(
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.listUsers(status, search);
  }

  @Get('users/:id')
  @UseGuards(AdminAuthGuard)
  async getUserDetails(@Param('id') id: string) {
    return this.adminService.getUserDetails(id);
  }

  @Patch('users/:id/status')
  @UseGuards(AdminAuthGuard)
  async updateUserStatus(
    @CurrentAdmin() admin: any,
    @Param('id') id: string,
    @Body('status') status: 'ACTIVE' | 'DEACTIVATED',
  ) {
    return this.adminService.updateUserStatus(admin.adminId, id, status);
  }

  @Get('admins')
  @UseGuards(AdminAuthGuard)
  async listAdmins(@CurrentAdmin() admin: any) {
    return this.adminService.listAdmins(admin.role);
  }

  @Post('admins')
  @UseGuards(AdminAuthGuard)
  async createAdmin(@CurrentAdmin() admin: any, @Body() data: CreateAdminDto) {
    return this.adminService.createAdmin(admin.adminId, admin.role, data);
  }

  @Patch('admins/:id')
  @UseGuards(AdminAuthGuard)
  async updateAdmin(
    @CurrentAdmin() admin: any,
    @Param('id') id: string,
    @Body() data: UpdateAdminDto,
  ) {
    return this.adminService.updateAdmin(admin.adminId, admin.role, id, data);
  }

  @Delete('admins/:id')
  @UseGuards(AdminAuthGuard)
  async deleteAdmin(@CurrentAdmin() admin: any, @Param('id') id: string) {
    return this.adminService.deleteAdmin(admin.adminId, admin.role, id);
  }

  // ----------------------------------------
  // RECIPE TRANSLATIONS MODERATION
  // ----------------------------------------

  @Get('translations')
  @UseGuards(AdminAuthGuard)
  async listTranslations(
    @Query('filter') filter?: 'ALL' | 'NEEDS_REVIEW' | 'COMPLETE' | 'REPORTED',
    @Query('locale') locale?: 'ALL' | 'UZ' | 'RU' | 'EN',
    @Query('search') search?: string,
  ) {
    return this.adminService.listRecipeTranslations(filter, locale, search);
  }

  @Patch('translations/:recipeId')
  @UseGuards(AdminAuthGuard)
  async updateRecipeTranslations(
    @CurrentAdmin() admin: any,
    @Param('recipeId') recipeId: string,
    @Body() data: UpdateRecipeTranslationsDto,
  ) {
    return this.adminService.updateRecipeTranslations(admin.adminId, recipeId, data);
  }
}
