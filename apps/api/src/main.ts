import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import express, { json, urlencoded } from 'express';
import { UPLOADS_ROOT_DIR } from './upload/upload.service.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // HTTP security headers (allow cross-origin static images from /uploads)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Allow larger dataset import payloads (default Express limit is 100kb)
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ extended: true, limit: '10mb' }));

  // Serve locally uploaded images (e.g. /uploads/recipes/<uuid>.jpg)
  app.use('/uploads', express.static(UPLOADS_ROOT_DIR));

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Cookie parser
  app.use(cookieParser());

  // CORS configuration
  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001',
    ],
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
  console.log(`[RECIPE FINDER API] Server running on http://localhost:${port}/api/v1`);
  console.log(`[RECIPE FINDER API] Swagger docs available on http://localhost:${port}/api/docs`);
}

bootstrap();
