import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getTableConfig } from 'drizzle-orm/pg-core';
import * as schema from '../db/schema.ts';
import { compileParameters } from '../db/query.ts';
import { getPostgresOptions, parseInt8, postgresOptions } from '../db/options.ts';
import { safeDatabaseError } from '../db/diagnostics.ts';

const tables = new Map(Object.values(schema).map((table) => {
  const config = getTableConfig(table);
  return [config.name, config] as const;
}));
const originalColumns = JSON.parse(readFileSync(new URL('./fixtures/sqlite-columns.json', import.meta.url), 'utf8')) as Record<string, string[]>;

void test('every original SQLite table and column is preserved', () => {
  for (const [name, columns] of Object.entries(originalColumns)) {
    const table = tables.get(name);
    assert.ok(table, name);
    const actual = new Set(table.columns.map((column) => column.name));
    for (const column of columns) assert.ok(actual.has(column), name + '.' + column);
  }
  assert.equal(tables.size, 20);
});

void test('runtime-only authentication data and private table policies are included', () => {
  for (const table of tables.values()) assert.equal(table.enableRLS, true, table.name);
  for (const name of ['user_invitations', 'auth_attempts', 'login_events']) assert.ok(tables.has(name));
  for (const [name, columns] of Object.entries({
    organizations: ['status', 'updated_at'],
    app_users: ['status', 'email_verified', 'job_title', 'phone_number', 'invitation_accepted_at', 'last_login_at', 'session_version'],
    app_sessions: ['session_version', 'last_seen_at', 'ip_address', 'user_agent'],
  })) {
    for (const nameOfColumn of columns) assert.ok(tables.get(name)?.columns.some((column) => column.name === nameOfColumn));
  }
});

void test('original named indexes and runtime partial unique indexes survive', () => {
  const original = readFileSync(new URL('../drizzle/0000_talentrank_core.sql', import.meta.url), 'utf8');
  const names = [...original.matchAll(/CREATE (?:UNIQUE )?INDEX `([^`]+)`/g)].map((match) => match[1]);
  const actual = new Set([...tables.values()].flatMap((table) => table.indexes.map((index) => index.config.name)));
  for (const name of [...names, 'idx_one_global_admin', 'idx_invitation_open_email', 'idx_app_sessions_user']) assert.ok(actual.has(name), name);
  const adminIndex = tables.get('app_users')?.indexes.find((index) => index.config.name === 'idx_one_global_admin');
  assert.equal(adminIndex?.config.unique, true);
  assert.ok(adminIndex?.config.where);
});

void test('SQLite numeric precision, JSON text and boolean semantics are retained', () => {
  assert.equal(schema.candidates.totalExperience.getSQLType(), 'double precision');
  assert.equal(schema.candidates.updatedAt.getSQLType(), 'bigint');
  assert.equal(schema.candidates.skillsJson.getSQLType(), 'text');
  assert.equal(schema.candidateResumes.isCurrent.getSQLType(), 'boolean');
  assert.equal(parseInt8('1788400000000'), 1788400000000);
  assert.throws(() => parseInt8('9223372036854775807'));
});

void test('pooler config disables prepared statements and requires TLS', () => {
  assert.equal(postgresOptions.prepare, false);
  assert.equal(postgresOptions.max, 1);
  assert.equal(postgresOptions.ssl, 'verify-full');
});

void test('custom CA preserves TLS verification and transaction-pooler options', () => {
  assert.equal(getPostgresOptions('').ssl, 'verify-full');
  const options = getPostgresOptions('trusted-ca-fixture');
  assert.deepEqual(options.ssl, { ca: 'trusted-ca-fixture', rejectUnauthorized: true });
  assert.equal(options.prepare, false);
  assert.equal(options.max, 1);
  assert.equal(options.connect_timeout, 10);
  assert.equal(options.types, postgresOptions.types);
});

void test('diagnostics never print driver messages, credentials, or unknown codes', () => {
  const secret = 'postgres://private:secret@example.invalid/database';
  const error = { code: 'SELF_SIGNED_CERT_IN_CHAIN', message: secret };
  assert.match(safeDatabaseError({ cause: error }), /^SELF_SIGNED_CERT_IN_CHAIN: TLS trust failure/);
  assert.ok(!safeDatabaseError(error).includes(secret));
  assert.ok(!safeDatabaseError({ code: secret, message: secret }).includes(secret));
  const circular: { cause?: unknown } = {};
  circular.cause = circular;
  assert.match(safeDatabaseError(circular), /^DATABASE_ERROR:/);
});

void test('migration runner rejects missing or conflicting modes before connecting', () => {
  for (const args of [[], ['--check', '--apply']]) {
    const result = spawnSync(process.execPath, [
      '--experimental-strip-types',
      fileURLToPath(new URL('../scripts/migrate-postgres.ts', import.meta.url)),
      ...args,
    ], { encoding: 'utf8', env: { ...process.env, DATABASE_URL: '' }, timeout: 15000 });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No changes made\. Pass either --check/);
    assert.ok(!result.stdout.includes('applied'));
  }
});

void test('bound SQL preserves literals and never interpolates user input', () => {
  assert.equal(compileParameters("SELECT '?' AS literal, ? AS value", ["' OR 1=1"]), "SELECT '?' AS literal, $1 AS value");
  assert.equal(compileParameters("SELECT 'it''s ?' WHERE id = ? -- ?\n", ['id']), "SELECT 'it''s ?' WHERE id = $1 -- ?\n");
  assert.equal(compileParameters('SELECT $$?$$, ? /* ? */', [1]), 'SELECT $$?$$, $1 /* ? */');
  assert.throws(() => compileParameters('SELECT ?', []));
  assert.throws(() => compileParameters('SELECT ?', [undefined]));
});
