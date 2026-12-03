import { describe, it, expect, afterEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { UploadService, UPLOADS_ROOT_DIR } from './upload.service.js';

describe('UploadService', () => {
  const service = new UploadService();
  const createdFiles: string[] = [];

  afterEach(async () => {
    while (createdFiles.length > 0) {
      const f = createdFiles.pop()!;
      await unlink(f).catch(() => {});
    }
  });

  it('saves a valid PNG image and returns public URL', async () => {
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);

    const res = await service.saveRecipeImage(
      {
        originalname: 'palov.png',
        mimetype: 'image/png',
        size: pngHeader.length,
        buffer: pngHeader,
      },
      'http://localhost:4000',
    );

    createdFiles.push(join(UPLOADS_ROOT_DIR, 'recipes', res.filename));

    expect(res.filename.endsWith('.png')).toBe(true);
    expect(res.url).toBe(`http://localhost:4000/uploads/recipes/${res.filename}`);
    expect(res.mimeType).toBe('image/png');
    expect(res.size).toBe(pngHeader.length);
  });

  it('rejects unsupported MIME types', async () => {
    await expect(
      service.saveRecipeImage(
        {
          originalname: 'script.svg',
          mimetype: 'image/svg+xml',
          size: 32,
          buffer: Buffer.from('<svg></svg>0000000000'),
        },
        'http://localhost:4000',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects spoofed files whose magic bytes are not a real image', async () => {
    await expect(
      service.saveRecipeImage(
        {
          originalname: 'fake.jpg',
          mimetype: 'image/jpeg',
          size: 32,
          buffer: Buffer.from('not-a-real-jpeg-image-payload'),
        },
        'http://localhost:4000',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects files larger than 5 MB', async () => {
    await expect(
      service.saveRecipeImage(
        {
          originalname: 'huge.jpg',
          mimetype: 'image/jpeg',
          size: 6 * 1024 * 1024,
          buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]),
        },
        'http://localhost:4000',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
