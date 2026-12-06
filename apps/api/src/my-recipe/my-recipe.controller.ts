import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MyRecipeService } from './my-recipe.service.js';
import { JwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';
import { PrivateRecipeInputDto, PrivateRecipeStatus } from '@recipe-finder/contracts';

@Controller('my-recipes')
@UseGuards(JwtAuthGuard)
export class MyRecipeController {
  constructor(private readonly myRecipeService: MyRecipeService) {}

  @Get()
  async list(
    @CurrentUser() user: any,
    @Query('status') status?: PrivateRecipeStatus,
    @Query('search') search?: string,
  ) {
    return this.myRecipeService.list(user.userId, status, search);
  }

  @Get('deleted')
  async listDeleted(@CurrentUser() user: any) {
    return this.myRecipeService.listDeleted(user.userId);
  }

  @Get(':id')
  async getById(
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    return this.myRecipeService.getById(user.userId, id);
  }

  @Post()
  async create(
    @CurrentUser() user: any,
    @Body() dto: PrivateRecipeInputDto,
  ) {
    return this.myRecipeService.create(user.userId, dto);
  }

  @Put(':id')
  async update(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: PrivateRecipeInputDto,
  ) {
    return this.myRecipeService.update(user.userId, id, dto);
  }

  @Delete(':id')
  async delete(
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    return this.myRecipeService.softDelete(user.userId, id);
  }

  @Post(':id/restore')
  async restore(
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    return this.myRecipeService.restore(user.userId, id);
  }
}
