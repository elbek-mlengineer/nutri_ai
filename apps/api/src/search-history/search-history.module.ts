import { Module } from '@nestjs/common';
import { SearchHistoryController } from './search-history.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [SearchHistoryController],
})
export class SearchHistoryModule {}
