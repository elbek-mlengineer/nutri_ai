import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export interface UploadedImageFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface UploadImageResult {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function detectImageExtFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return '.jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return '.png';
  }
  // GIF: "GIF87a" or "GIF89a"
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return '.gif';
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return '.webp';
  }
  return null;
}

export const UPLOADS_ROOT_DIR = resolve(__dirname, '..', '..', 'uploads');

@Injectable()
export class UploadService {
  async saveRecipeImage(
    file: UploadedImageFile | undefined,
    publicBaseUrl: string,
  ): Promise<UploadImageResult> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Rasm fayli yuborilmadi');
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new BadRequestException("Rasm hajmi 5 MB dan oshmasligi kerak");
    }

    if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
      throw new BadRequestException(
        'Faqat JPG, PNG, WEBP yoki GIF formatdagi rasmlarni yuklash mumkin',
      );
    }

    const detectedExt = detectImageExtFromMagicBytes(file.buffer);
    if (!detectedExt) {
      throw new BadRequestException("Fayl haqiqiy rasm formatida emas");
    }

    const recipesDir = join(UPLOADS_ROOT_DIR, 'recipes');
    await mkdir(recipesDir, { recursive: true });

    const filename = `${randomUUID()}${detectedExt}`;
    const filePath = join(recipesDir, filename);
    await writeFile(filePath, file.buffer);

    const cleanBase = publicBaseUrl.replace(/\/+$/, '');
    return {
      url: `${cleanBase}/uploads/recipes/${filename}`,
      filename,
      size: file.size,
      mimeType: file.mimetype,
    };
  }
}
