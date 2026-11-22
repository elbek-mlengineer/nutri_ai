import { PrismaClient, AdminRole } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function bootstrapAdmin() {
  const email = process.env.SUPERADMIN_EMAIL || 'admin@recipefinder.uz';
  const rawPassword = process.env.SUPERADMIN_PASSWORD || 'RecipeFinder2026!SecureAdmin';
  const displayName = process.env.SUPERADMIN_NAME || 'Recipe Finder Superadmin';

  console.log(`[BOOTSTRAP] Checking for superadmin: ${email}...`);

  const existing = await prisma.adminUser.findUnique({
    where: { email },
  });

  if (existing) {
    console.log(`[BOOTSTRAP] Admin user ${email} already exists (ID: ${existing.id}).`);
    return;
  }

  const passwordHash = await argon2.hash(rawPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const admin = await prisma.adminUser.create({
    data: {
      email,
      passwordHash,
      displayName,
      role: AdminRole.SUPER_ADMIN,
    },
  });

  console.log(`[BOOTSTRAP] Successfully created SUPER_ADMIN: ${admin.email} (ID: ${admin.id})`);
}

bootstrapAdmin()
  .catch((e) => {
    console.error('[BOOTSTRAP ERROR]', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
