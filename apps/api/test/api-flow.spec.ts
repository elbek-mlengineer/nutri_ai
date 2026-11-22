import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Recipe Finder Full API Flow (Integration Tests)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: any;

  let consumerToken: string;
  let consumerUserId: string;
  let omeletteId: string;
  let plovId: string;
  let eggIngredientId: string;
  let tomatoIngredientId: string;
  let oilIngredientId: string;
  let adminToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);

    // Fetch seeded ingredient and recipe IDs
    const egg = await prisma.ingredient.findUnique({ where: { slug: 'egg' } });
    const tomato = await prisma.ingredient.findUnique({ where: { slug: 'tomato' } });
    const oil = await prisma.ingredient.findUnique({ where: { slug: 'cooking-oil' } });
    const salt = await prisma.ingredient.findUnique({ where: { slug: 'salt' } });
    const omelette = await prisma.publicRecipe.findUnique({ where: { slugEn: 'classic-egg-omelette' } });
    const plov = await prisma.publicRecipe.findUnique({ where: { slugEn: 'traditional-uzbek-plov-palov' } });

    eggIngredientId = egg?.id || '';
    tomatoIngredientId = tomato?.id || '';
    oilIngredientId = oil?.id || '';
    omeletteId = omelette?.id || '';
    plovId = plov?.id || '';
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. Authenticates consumer via Google mock token', async () => {
    const res = await request(server)
      .post('/api/v1/auth/google')
      .send({ idToken: 'mock-google-token-test-user-1' })
      .expect(200);

    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe('user-test-user-1@example.com');
    expect(res.body.user.preferences?.language).toBe('UZ');

    consumerToken = res.body.accessToken;
    consumerUserId = res.body.user.id;
  });

  it('2. Searches canonical ingredients by multilingual transliterated name', async () => {
    const res = await request(server)
      .get('/api/v1/ingredients?q=pomidor')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    const found = res.body.find((i: any) => i.slug === 'tomato');
    expect(found).toBeDefined();
    expect(found.nameUz).toBe('Pomidor');
    expect(found.nameRu).toBe('Помидор');
    expect(found.nameEn).toBe('Tomato');
  });

  it('3. Discovers recipes using deterministic matching engine', async () => {
    const salt = await prisma.ingredient.findUnique({ where: { slug: 'salt' } });

    // With egg, tomato, oil, salt -> Omelette is a FULL MATCH
    const res = await request(server)
      .post('/api/v1/recipes/match')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        ingredientIds: [eggIngredientId, tomatoIngredientId, oilIngredientId, salt!.id],
      })
      .expect(200);

    expect(res.body.fullMatches).toBeDefined();
    expect(res.body.partialMatches).toBeDefined();

    // Omelette should be a Full Match
    const omeletteMatch = res.body.fullMatches.items.find((r: any) => r.id === omeletteId);
    expect(omeletteMatch).toBeDefined();
    expect(omeletteMatch.matchType).toBe('FULL_MATCH');
    expect(omeletteMatch.missingRequiredCount).toBe(0);

    // Without salt -> Omelette is a PARTIAL MATCH missing 1 ingredient (Salt)
    const partialRes = await request(server)
      .post('/api/v1/recipes/match')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        ingredientIds: [eggIngredientId, tomatoIngredientId, oilIngredientId],
      })
      .expect(200);

    const omelettePartial = partialRes.body.partialMatches.items.find((r: any) => r.id === omeletteId);
    expect(omelettePartial).toBeDefined();
    expect(omelettePartial.matchType).toBe('PARTIAL_MATCH');
    expect(omelettePartial.missingRequiredCount).toBe(1);
    expect(omelettePartial.missingIngredientNames[0].en).toBe('Salt');
  });

  it('4. Retrieves public recipe details with scaled servings', async () => {
    const res = await request(server)
      .get(`/api/v1/recipes/${omeletteId}?servings=4`)
      .expect(200);

    expect(res.body.id).toBe(omeletteId);
    expect(res.body.baseServings).toBe(4);
    // Base recipe is 2 servings with 4 eggs. At 4 servings it scales to 8 eggs!
    const eggIng = res.body.ingredients.find((i: any) => i.ingredientId === eggIngredientId);
    expect(eggIng).toBeDefined();
    expect(eggIng.amountNumeric).toBe(8);
  });

  it('5. Manages Interactive Cooking Sessions & Timers', async () => {
    // Start session
    const startRes = await request(server)
      .post('/api/v1/cooking-sessions')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({ recipeId: omeletteId, servings: 2 })
      .expect(201);

    const sessionId = startRes.body.id;
    expect(startRes.body.status).toBe('ACTIVE');
    expect(startRes.body.currentStep).toBe(1);

    // Update progress
    const progressRes = await request(server)
      .patch(`/api/v1/cooking-sessions/${sessionId}/progress`)
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({ currentStep: 2, completedSteps: [1] })
      .expect(200);

    expect(progressRes.body.currentStep).toBe(2);
    expect(progressRes.body.completedSteps).toEqual([1]);

    // Sync timer
    const timerRes = await request(server)
      .post(`/api/v1/cooking-sessions/${sessionId}/timer`)
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({ action: 'start', durationSeconds: 180 })
      .expect(201);

    expect(timerRes.body.timerIsRunning).toBe(true);
    expect(timerRes.body.timerDeadline).toBeDefined();

    // Complete session
    const completeRes = await request(server)
      .post(`/api/v1/cooking-sessions/${sessionId}/complete`)
      .set('Authorization', `Bearer ${consumerToken}`)
      .expect(201);

    expect(completeRes.body.status).toBe('COMPLETED');
  });

  it('6. Manages User Favorites & Ratings', async () => {
    // Add favorite
    await request(server)
      .post(`/api/v1/favorites/${omeletteId}`)
      .set('Authorization', `Bearer ${consumerToken}`)
      .expect(201);

    // List favorites
    const favRes = await request(server)
      .get('/api/v1/favorites')
      .set('Authorization', `Bearer ${consumerToken}`)
      .expect(200);

    expect(favRes.body.some((f: any) => f.id === omeletteId)).toBe(true);

    // Rate recipe
    const rateRes = await request(server)
      .post(`/api/v1/recipes/${omeletteId}/rate`)
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({ rating: 5 })
      .expect(201);

    expect(rateRes.body.userRating).toBe(5);
  });

  it('7. Creates, autosaves and manages My Recipes (Private Recipes)', async () => {
    // Create draft
    const createRes = await request(server)
      .post('/api/v1/my-recipes')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        title: 'Mening Oilaviy Taomim',
        description: 'Buvimdan qolgan maxfiy retsept',
        servings: 4,
        ingredients: [
          { name: 'Kartoshka', amount: '500', unit: 'g', displayOrder: 1 },
        ],
        steps: [
          { stepNumber: 1, instruction: 'Kartoshkani tozalab mayda to\'g\'rang.' },
        ],
      })
      .expect(201);

    const privateId = createRes.body.id;
    expect(createRes.body.status).toBe('DRAFT');
    expect(createRes.body.revision).toBe(1);

    // Update draft with revision bump
    const updateRes = await request(server)
      .put(`/api/v1/my-recipes/${privateId}`)
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        title: 'Mening Yangilangan Taomim',
        revision: 1,
      })
      .expect(200);

    expect(updateRes.body.title).toBe('Mening Yangilangan Taomim');
    expect(updateRes.body.revision).toBe(2);
  });

  it('8. Authenticates Admin and views real Dashboard Metrics', async () => {
    const loginRes = await request(server)
      .post('/api/v1/admin/auth/login')
      .send({
        email: 'admin@recipefinder.uz',
        password: 'RecipeFinder2026!SecureAdmin',
      })
      .expect(201);

    expect(loginRes.body.accessToken).toBeDefined();
    expect(loginRes.body.admin.role).toBe('SUPER_ADMIN');
    adminToken = loginRes.body.accessToken;

    const metricsRes = await request(server)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(metricsRes.body.totalRecipes).toBeGreaterThanOrEqual(5);
    expect(metricsRes.body.totalIngredients).toBeGreaterThanOrEqual(15);
  });

  it('9. Executes Admin Dataset Import into DRAFT recipes', async () => {
    const importPayload = [
      {
        titleUz: 'Import Qilingan Sho\'rva',
        titleEn: 'Imported Hearty Soup',
        prepTimeMinutes: 10,
        cookTimeMinutes: 20,
        cuisine: 'INTERNATIONAL',
        difficulty: 'EASY',
      },
    ];

    const importRes = await request(server)
      .post('/api/v1/admin/imports')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        format: 'JSON',
        fileName: 'test-dataset.json',
        data: importPayload,
      })
      .expect(201);

    expect(importRes.body.importedCount).toBe(1);
    expect(importRes.body.failedCount).toBe(0);
  });
});
