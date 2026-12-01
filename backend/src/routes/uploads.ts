/**
 * Admin photo upload for destinations and tour packages.
 * Files are stored on disk in UPLOAD_DIR (default backend/uploads, ignored by git) and served at /uploads/<file>.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { destinations, tourPackages } from '../db/schema.js';
import { env } from '../env.js';
import { AppError } from '../lib/errors.js';
import { idParam } from '../lib/validation.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

export const UPLOAD_DIR = path.resolve(env.UPLOAD_DIR);
mkdirSync(UPLOAD_DIR, { recursive: true });

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    // Never trust the client's file name: random name + extension from the checked MIME type
    filename: (_req, file, cb) => cb(null, `${randomUUID()}.${EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (EXT[file.mimetype]) cb(null, true);
    else cb(new AppError(400, 'Please upload a JPG, PNG or WebP image', 'BAD_IMAGE'));
  },
});

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth, requireAdmin);

uploadsRouter.post('/destinations/:id/photo', upload.single('photo'), async (req, res) => {
  const { id } = idParam.parse(req.params);
  if (!req.file) throw new AppError(400, 'Choose a photo to upload (form field "photo")', 'NO_FILE');
  const [row] = await db.update(destinations).set({ imageUrl: `/uploads/${req.file.filename}` }).where(eq(destinations.id, id)).returning();
  if (!row) throw new AppError(404, 'Destination not found', 'NOT_FOUND');
  res.json({ destination: row });
});

uploadsRouter.post('/tours/:id/photo', upload.single('photo'), async (req, res) => {
  const { id } = idParam.parse(req.params);
  if (!req.file) throw new AppError(400, 'Choose a photo to upload (form field "photo")', 'NO_FILE');
  const [row] = await db.update(tourPackages).set({ imageUrl: `/uploads/${req.file.filename}` }).where(eq(tourPackages.id, id)).returning();
  if (!row) throw new AppError(404, 'Tour package not found', 'NOT_FOUND');
  res.json({ tour: row });
});
