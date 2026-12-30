import * as dotenv from 'dotenv';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';

// Load workspace root .env first (single source of truth matching Vite's envDir),
// then fall back to local apps/api/.env for any unset variables
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import express, { json, urlencoded } from 'express';
import { UPLOADS_ROOT_DIR } from './upload/upload.service.js';
import { StructuredLoggerService } from './common/logger/structured-logger.service.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor.js';

async function bootstrap() {
  const logger = new StructuredLoggerService();
  const app = await NestFactory.create(AppModule, { logger });

  // HTTP security headers (allow cross-origin static images from /uploads)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Allow larger dataset import payloads (default Express limit is 100kb)
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ extended: true, limit: '10mb' }));

  // Serve locally uploaded images with long browser caching (e.g. /uploads/recipes/<uuid>.jpg)
  app.use(
    '/uploads',
    express.static(UPLOADS_ROOT_DIR, {
      maxAge: '30d',
      etag: true,
    }),
  );

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Cookie parser
  app.use(cookieParser());

  // CORS configuration (read dynamically from WEB_URL, ADMIN_URL, and optional CORS_ORIGINS)
  const normalizeOrigin = (origin: string) => origin.trim().replace(/\/+$/, '');
  const envOrigins = [
    process.env.WEB_URL,
    process.env.ADMIN_URL,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map(normalizeOrigin);

  const devFallbackOrigins =
    process.env.NODE_ENV !== 'production' || envOrigins.length === 0
      ? [
          'http://localhost:3000',
          'http://localhost:3001',
          'http://127.0.0.1:3000',
          'http://127.0.0.1:3001',
        ]
      : [];

  const allowedOrigins = Array.from(new Set([...envOrigins, ...devFallbackOrigins]));
  const isDev = process.env.NODE_ENV !== 'production';

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const cleanOrigin = normalizeOrigin(origin);
      if (allowedOrigins.includes(cleanOrigin)) {
        callback(null, true);
        return;
      }
      // In local development, allow any localhost / 127.0.0.1 port (e.g. Vite fallback 3002, 3003)
      if (isDev && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleanOrigin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS blocked for origin: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With'],
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: false,
    }),
  );

  // Global exception filter (normalizes HttpException + Prisma errors) & structured HTTP logger
  app.useGlobalFilters(new HttpExceptionFilter(logger));
  app.useGlobalInterceptors(new LoggingInterceptor(logger));

  // Swagger OpenAPI Documentation
  const config = new DocumentBuilder()
    .setTitle('Recipe Finder API')
    .setDescription(
      'Contract-first REST API for Recipe Finder — Discover what you can cook with the ingredients you already have.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 4000;
  await app.listen(port);
  logger.log(`Server running on http://localhost:${port}/api/v1`, 'Bootstrap');
  logger.log(`Swagger docs available on http://localhost:${port}/api/docs`, 'Bootstrap');
  logger.log(`Allowed CORS origins: ${allowedOrigins.join(', ')}`, 'Bootstrap');
}

bootstrap();
