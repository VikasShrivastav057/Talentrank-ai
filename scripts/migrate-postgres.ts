import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { getPostgresOptions } from '../db/options.ts';
import { safeDatabaseError } from '../db/diagnostics.ts';
import { createDatabase } from '../db/query.ts';
import { validateDatabaseSchema } from '../db/validate.ts';
import { fileURLToPath } from 'node:url';

const checkOnly = process.argv.includes('--check');
const apply = process.argv.includes('--apply');

if (checkOnly === apply) {
  console.error('No changes made. Pass either --check (read-only) or --apply (schema changes), not both.');
  process.exitCode = 1;
} else if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. No changes made.');
  process.exitCode = 1;
} else {
  let client: ReturnType<typeof postgres> | undefined;
  try {
    const connection = postgres(process.env.DATABASE_URL, getPostgresOptions());
    client = connection;
    if (checkOnly) {
      await connection.begin('read only', async (transaction) => {
        const result = await transaction.unsafe('select 1 as ok');
        console.log('CONNECTED:', result[0].ok, '(verified TLS; read-only check)');
        try {
          await validateDatabaseSchema(createDatabase(() => transaction as unknown as ReturnType<typeof postgres>));
          console.log('SCHEMA_READY: All expected tables and columns are present.');
        } catch (error) {
          if (error instanceof Error && error.message.startsWith('PostgreSQL schema is not ready.')) {
            console.log('SCHEMA_PENDING: Expected tables or columns are missing. No migration was applied.');
            process.exitCode = 2;
          } else {
            throw error;
          }
        }
      });
    } else {
      await migrate(drizzle(connection), {
        migrationsFolder: fileURLToPath(new URL('../drizzle-postgres/', import.meta.url)),
      });
      console.log('PostgreSQL schema migrations applied. Existing D1 records have NOT been imported.');
    }
  } catch (error) {
    console.error((checkOnly ? 'Read-only check failed. ' : 'Migration failed. ') + safeDatabaseError(error));
    process.exitCode = 1;
  } finally {
    await client?.end({ timeout: 5 });
  }
}
