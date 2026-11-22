import { Module } from '@nestjs/common';
import { ErrorReportController } from './error-report.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [ErrorReportController],
})
export class ErrorReportModule {}
