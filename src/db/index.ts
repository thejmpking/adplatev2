import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function getSupabaseConnectionString(): string {
  const connectionString =
    process.env.SUPABASE_DB_URL?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    '';

  if (!connectionString || process.env.VERCEL !== '1') {
    return connectionString;
  }

  const connection = new URL(connectionString);
  const projectRef = 'nruegnenmltgoxwtaodj';
  if (connection.hostname !== `db.${projectRef}.supabase.co`) {
    return connectionString;
  }

  // This project's direct endpoint is IPv6-only. Its shared pooler keeps the
  // configured credentials in Vercel and accepts connections over IPv4.
  connection.hostname = 'aws-1-ap-northeast-1.pooler.supabase.com';
  connection.port = '6543';
  connection.username = `${connection.username}.${projectRef}`;
  return connection.href;
}

export const databaseProvider = getSupabaseConnectionString() ? 'supabase' : 'cloudsql-fallback';

function buildPoolConfig(): PoolConfig {
  const connectionString = getSupabaseConnectionString();

  if (connectionString) {
    const isLocal =
      connectionString.includes('localhost') ||
      connectionString.includes('127.0.0.1') ||
      connectionString.includes('sslmode=disable');

    return {
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    };
  }

  if (process.env.SQL_HOST && process.env.SQL_DB_NAME) {
    return {
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    };
  }

  throw new Error(
    'Database configuration missing. Set SUPABASE_DB_URL, DATABASE_URL, or POSTGRES_URL in environment variables.'
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle PostgreSQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
