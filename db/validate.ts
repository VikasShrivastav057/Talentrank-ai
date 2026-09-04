import { getTableConfig } from 'drizzle-orm/pg-core';
import * as schema from './schema.ts';
import type { createDatabase } from './query.ts';

export async function validateDatabaseSchema(database: ReturnType<typeof createDatabase>) {
  const { results } = await database.prepare(
    'SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()',
  ).all<{ table_name: string; column_name: string }>();
  const actual = new Set(results.map((column) => column.table_name + '.' + column.column_name));
  for (const table of Object.values(schema)) {
    const config = getTableConfig(table);
    for (const column of config.columns) {
      if (!actual.has(config.name + '.' + column.name)) {
        throw new Error('PostgreSQL schema is not ready. Apply the reviewed database migrations before starting the app.');
      }
    }
  }
}
