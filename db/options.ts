// Preserve SQLite's numeric response contract, including millisecond timestamps.
export function parseInt8(value: string): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error('Database integer exceeds JavaScript safe range.');
  return number;
}

export const postgresOptions = {
  prepare: false,
  max: 1,
  idle_timeout: 20,
  connect_timeout: 10,
  max_lifetime: 60 * 5,
  ssl: 'verify-full' as const,
  types: {
    int8: { to: 20, from: [20], serialize: String, parse: parseInt8 },
  },
};

// The pooler's CA may not be in Node's default trust store. Never fall back
// to plaintext or skip certificate/hostname verification when trust fails.
export function getPostgresOptions(ca = process.env.DATABASE_SSL_CA_CERT) {
  return {
    ...postgresOptions,
    ssl: ca ? { ca, rejectUnauthorized: true } : postgresOptions.ssl,
  };
}
