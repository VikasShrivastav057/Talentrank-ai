// Only fixed messages are emitted: driver messages can contain credentials,
// SQL parameters, connection strings, and candidate data.
export function safeDatabaseError(error: unknown): string {
  const messages: Record<string, string> = {
    SELF_SIGNED_CERT_IN_CHAIN: 'TLS trust failure. Supply the trusted database CA via DATABASE_SSL_CA_CERT or NODE_EXTRA_CA_CERTS.',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'TLS trust failure. Supply the trusted database CA.',
    UNABLE_TO_GET_ISSUER_CERT_LOCALLY: 'TLS trust failure. Supply the trusted database CA.',
    CERT_HAS_EXPIRED: 'TLS certificate expired.',
    ERR_TLS_CERT_ALTNAME_INVALID: 'TLS certificate hostname mismatch.',
    CONNECT_TIMEOUT: 'Database connection timed out.',
    ECONNREFUSED: 'Database connection refused.',
    EACCES: 'Network access denied.',
    ENOTFOUND: 'Database DNS lookup failed.',
    '28P01': 'Database authentication failed.',
    '42501': 'Insufficient database permissions.',
    '42P07': 'A migration object already exists. Review migration state.',
  };
  const seen = new Set<unknown>();
  while (error && typeof error === 'object' && !seen.has(error)) {
    seen.add(error);
    const { code, cause } = error as { code?: unknown; cause?: unknown };
    if (typeof code === 'string' && Object.hasOwn(messages, code)) return code + ': ' + messages[code];
    error = cause;
  }
  return 'DATABASE_ERROR: Database operation failed. Connection details and driver messages are withheld.';
}
