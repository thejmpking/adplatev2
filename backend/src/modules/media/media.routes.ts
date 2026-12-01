import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';
import { sanitizeSvg } from '../../utils/sanitizeSvg.ts';
import { readStoredMedia, storeMedia, useDatabaseMedia } from './media.storage.ts';

const ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

const maxUploadMiB = useDatabaseMedia ? 4 : 8;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxUploadMiB * 1024 * 1024, files: 1 },
}).single('file');

export const mediaRouter = Router();

mediaRouter.get('/files/:filename', async (req, res) => {
  const { filename } = req.params;
  if (!useDatabaseMedia || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:svg|webp)$/.test(filename)) {
    return res.sendStatus(404);
  }

  try {
    const image = await readStoredMedia(filename);
    if (!image) return res.sendStatus(404);

    return res.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Type': image.mime_type,
      'Content-Security-Policy': "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'",
    }).send(image.content);
  } catch (error) {
    console.error('Failed to read uploaded media:', error);
    return res.sendStatus(503);
  }
});

mediaRouter.post(
  '/upload',
  requireAuth,
  requireAdmin,
  (req, res, next) => {
    upload(req, res, (error: unknown) => {
      if (!error) return next();

      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ success: false, error: `Image exceeds the ${maxUploadMiB} MB upload limit` });
      }
      return res.status(400).json({ success: false, error: 'Upload one image file' });
    });
  },
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No image file provided' });
    }
    if (!ALLOWED_MIMES.has(req.file.mimetype)) {
      return res.status(400).json({ success: false, error: 'Choose a PNG, JPEG, WebP, or SVG image' });
    }

    const isSvg = req.file.mimetype === 'image/svg+xml';
    let content: Buffer;
    try {
      content = isSvg
        ? Buffer.from(sanitizeSvg(req.file.buffer.toString('utf8')), 'utf8')
        : await sharp(req.file.buffer)
          .rotate()
          .resize({ width: 1920, height: 1080, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 86 })
          .toBuffer();
    } catch {
      return res.status(400).json({ success: false, error: 'The selected file could not be decoded as an image' });
    }

    const filename = `${crypto.randomUUID()}.${isSvg ? 'svg' : 'webp'}`;
    const mimeType = isSvg ? 'image/svg+xml' : 'image/webp';

    try {
      const url = await storeMedia(filename, mimeType, content);
      return res.status(201).json({ success: true, data: { url, mimeType, size: content.length } });
    } catch (error) {
      console.error('Failed to store uploaded media:', error);
      return res.status(503).json({ success: false, error: 'Image storage is temporarily unavailable. Try again.' });
    }
  }
);
