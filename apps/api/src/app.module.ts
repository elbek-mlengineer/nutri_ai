import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { IngredientModule } from './ingredient/ingredient.module.js';
import { RecipeModule } from './recipe/recipe.module.js';
import { CookingModule } from './cooking/cooking.module.js';
import { MyRecipeModule } from './my-recipe/my-recipe.module.js';
import { FavoriteModule } from './favorite/favorite.module.js';
import { RatingModule } from './rating/rating.module.js';
import { SearchHistoryModule } from './search-history/search-history.module.js';
import { NotificationModule } from './notification/notification.module.js';
import { ErrorReportModule } from './error-report/error-report.module.js';
import { AdminModule } from './admin/admin.module.js';
import { UploadModule } from './upload/upload.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    IngredientModule,
    RecipeModule,
    CookingModule,
    MyRecipeModule,
    FavoriteModule,
    RatingModule,
    SearchHistoryModule,
    NotificationModule,
    ErrorReportModule,
    AdminModule,
    UploadModule,
  ],
})
export class AppModule {}
