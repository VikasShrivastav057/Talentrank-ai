import { defineConfig } from 'drizzle-kit';

// Generation is offline; the explicit migration script loads .env.local.
export default defineConfig({
  out: './drizzle-postgres',
  schema: './db/schema.ts',
  dialect: 'postgresql',
});
