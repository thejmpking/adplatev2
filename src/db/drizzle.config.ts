import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_DB_URL?.trim() || process.env.DATABASE_URL?.trim();

function buildDrizzleConfig() {
  if (supabaseUrl) {
    return defineConfig({
      schema: './src/db/schema.ts',
      out: './drizzle',
      dialect: 'postgresql',
      schemaFilter: ['public'],
      dbCredentials: {
        url: supabaseUrl,
      },
      verbose: true,
    });
  }

  const sqlHost = process.env.SQL_HOST;
  const sqlDbName = process.env.SQL_DB_NAME;
  const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
  const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;

  if (!sqlHost || !sqlDbName || !user || !password) {
    throw new Error(
      'Set SUPABASE_DB_URL or DATABASE_URL (recommended) before running Drizzle migrations.'
    );
  }

  return defineConfig({
    schema: './src/db/schema.ts',
    out: './drizzle',
    dialect: 'postgresql',
    schemaFilter: ['public'],
    dbCredentials: {
      host: sqlHost,
      user,
      password,
      database: sqlDbName,
      ssl: false,
    },
    verbose: true,
  });
}

export default buildDrizzleConfig();
