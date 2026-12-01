import fs from 'node:fs/promises';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { createPool, db } from '../../../../src/db/index.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
export const useDatabaseMedia = process.env.VERCEL === '1';

let mediaTableReady: Promise<void> | undefined;

function ensureMediaTable(): Promise<void> {
  mediaTableReady ??= db.transaction(async (transaction) => {
    // Serialize initialization across function instances.
    await transaction.execute(sql`select pg_advisory_xact_lock(231605, 1)`);
    await transaction.execute(sql`create schema if not exists adplate_media`);
    await transaction.execute(sql`
      create table if not exists adplate_media.images (
        filename text primary key,
        mime_type text not null check (mime_type in ('image/svg+xml', 'image/webp')),
        content bytea not null
      )
    `);
  }).catch((error: unknown) => {
    mediaTableReady = undefined;
    throw error;
  });

  return mediaTableReady;
}

export async function storeMedia(filename: string, mimeType: string, content: Buffer): Promise<string> {
  if (!useDatabaseMedia) {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOADS_DIR, filename), content);
    return `/uploads/${filename}`;
  }

  await ensureMediaTable();
  await createPool().query(
    'insert into adplate_media.images (filename, mime_type, content) values ($1, $2, $3)',
    [filename, mimeType, content]
  );
  return `/api/v1/media/files/${filename}`;
}

export async function readStoredMedia(filename: string) {
  await ensureMediaTable();
  const result = await createPool().query<{ mime_type: string; content: Buffer }>(
    'select mime_type, content from adplate_media.images where filename = $1',
    [filename]
  );
  return result.rows[0];
}
