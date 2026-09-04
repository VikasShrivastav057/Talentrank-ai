import 'server-only';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema';
import { createDatabase } from './query';
import { getPostgresOptions } from './options';
import { validateDatabaseSchema } from './validate';

let client: ReturnType<typeof postgres> | undefined;
let database: ReturnType<typeof createDatabase> | undefined;
let readiness: Promise<void> | undefined;

export function getSqlClient() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('Server database configuration is missing.');
    client = postgres(url, getPostgresOptions());
  }
  return client;
}

export function getDb() {
  return drizzle(getSqlClient(), { schema });
}

export function getDatabase() {
  return database ??= createDatabase(getSqlClient);
}

// Only explicit migrations may change schema. Retry a failed readiness check.
export function ensureDatabaseReady() {
  return readiness ??= validateDatabaseSchema(getDatabase()).catch((error) => {
    readiness = undefined;
    throw error;
  });
}
