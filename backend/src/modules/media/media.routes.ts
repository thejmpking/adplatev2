import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';
import { sanitizeSvg } from '../../utils/sanitizeSvg.ts';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB limit
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error('Unsupported file type. Only PNG, JPEG, WebP, and SVG are allowed.'));
      return;
    }
    cb(null, true);
  },
});

export const mediaRouter = Router();

mediaRouter.post(
  '/upload',
  requireAuth,
  requireAdmin,
  upload.single('file'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: 'No image file provided' });
      }

      const fileId = crypto.randomUUID();

      if (req.file.mimetype === 'image/svg+xml') {
        const rawText = req.file.buffer.toString('utf8');
        const safeSvg = sanitizeSvg(rawText);
        const filename = `${fileId}.svg`;
        const targetPath = path.resolve(UPLOADS_DIR, filename);
        if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
          return res.status(400).json({ success: false, error: 'Invalid upload path' });
        }
        await fs.promises.writeFile(targetPath, safeSvg, 'utf8');
        return res.status(201).json({
          success: true,
          data: {
            url: `/uploads/${filename}`,
            mimeType: 'image/svg+xml',
            size: Buffer.byteLength(safeSvg, 'utf8'),
          },
        });
      }

      const optimizedBuffer = await sharp(req.file.buffer)
        .rotate()
        .resize({ width: 1920, height: 1080, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 86 })
        .toBuffer();

      const filename = `${fileId}.webp`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(400).json({ success: false, error: 'Invalid upload path' });
      }
      await fs.promises.writeFile(targetPath, optimizedBuffer);

      return res.status(201).json({
        success: true,
        data: {
          url: `/uploads/${filename}`,
          mimeType: 'image/webp',
          size: optimizedBuffer.length,
        },
      });
    } catch (err) {
      console.error('Media upload failed:', err);
      return res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to process uploaded media',
      });
    }
  }
);
