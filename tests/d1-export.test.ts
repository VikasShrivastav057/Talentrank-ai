import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXPECTED, TABLES, handleExport, EXPORT_HEADERS } from '../lib/d1-export.ts';
import { sha256, type D1Reader, type ReadStatement } from '../lib/d1-export-auth.ts';
import { verifyExport, decodeCell } from '../scripts/verify-d1-export.mjs';
import { downloadExport } from '../scripts/download-d1-export.mjs';

const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
const origin = 'https://talentrank-ai.vikas057.chatgpt.site';
const session = 'a'.repeat(64);
const now = Date.now();
const secret = 'v1.' + now + '.' + (now + 900000) + '.' + 'b'.repeat(64);
const config = { enabled: 'true', secret, adminEmail: 'admin@example.test' };
function request(overrides: Record<string, string> = {}, method = 'POST') {
  return new Request(origin + '/api/admin/d1-export', { method, headers: {
    Origin: origin, Cookie: 'talentrank_session=' + session, 'X-D1-Export-Secret': secret, ...overrides,
  } });
}
async function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  for (const table of TABLES) sqlite.exec('CREATE TABLE ' + quote(table) + ' (' +
    EXPECTED[table].map(c => quote(c.name) + ' ' + c.type + (c.pk ? ' PRIMARY KEY' : '')).join(',') + ')');
  sqlite.prepare("INSERT INTO app_users (id,email,role,status,session_version,password_hash,password_salt) VALUES ('admin','admin@example.test','admin','active',1,?,?)").run('c'.repeat(64), 'd'.repeat(32));
  sqlite.prepare("INSERT INTO app_sessions (id,user_id,token_hash,session_version,expires_at) VALUES ('session','admin',?,1,?)").run(await sha256(session), now + 3600000);
  const statements: string[] = [];
  function statement(sql: string, values: (string | number | null)[] = []): ReadStatement {
    return {
      bind: (...bound) => statement(sql, bound),
      all: async () => {
        statements.push(sql);
        assert.match(sql, /^SELECT /);
        assert.doesNotMatch(sql, /\b(?:INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|REPLACE|PRAGMA)\b/i);
        return { success: true, results: sqlite.prepare(sql).all(...values), meta: { rows_written: 0, changed_db: false } };
      },
    };
  }
  const db: D1Reader = {
    prepare: statement,
    batch: async statements => {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const stmt of statements) results.push(await stmt.all());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  return { sqlite, db, statements };
}

void test('disabled, unauthorized, bad secret, cross-origin and non-POST requests fail closed', async () => {
  const f = await fixture();
  try {
    for (const [req, cfg, status] of [
      [request(), { ...config, enabled: undefined }, 404],
      [request({ Cookie: '' }), config, 401],
      [request({ 'X-D1-Export-Secret': 'wrong' }), config, 403],
      [request({ Origin: 'https://attacker.invalid' }), config, 403],
      [request({ Origin: '' }), config, 403],
      [request({}, 'GET'), config, 405],
      [request(), { ...config, secret: 'v1.1700000000000.1700000900000.' + 'b'.repeat(64) }, 403],
    ] as const) {
      const response = await handleExport(req, f.db, cfg);
      assert.equal(response.status, status);
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      assert.ok(!(await response.text()).includes(secret));
    }
    assert.equal(f.statements.length, 0);
  } finally { f.sqlite.close(); }
});

void test('non-admin, inactive, wrong email, expired and revoked sessions are rejected using reads only', async () => {
  for (const change of [
    "UPDATE app_users SET role='recruiter'", "UPDATE app_users SET status='suspended'",
    "UPDATE app_users SET email='other@example.test'", 'UPDATE app_sessions SET expires_at=0',
    'UPDATE app_users SET session_version=2',
  ]) {
    const f = await fixture();
    try {
      f.sqlite.exec(change);
      assert.equal((await handleExport(request(), f.db, config)).status, 403);
      assert.equal(f.statements.length, 1);
    } finally { f.sqlite.close(); }
  }
});

void test('all 20 tables, empty tables and every cell are exported deterministically without D1 writes', async () => {
  const f = await fixture();
  try {
    const longJson = ' { "evidence" : "' + 'long '.repeat(10000) + '", "unicode":"漢字 café 😀" } ';
    f.sqlite.prepare('INSERT INTO candidates (id,full_name,email,skills_json,created_at,ai_summary) VALUES (?,?,?,?,CAST(? AS INTEGER),?)')
      .run('candidate', '漢字 café 😀', null, longJson, '9223372036854775807', '\u0000line\nsecond');
    const response = await handleExport(request(), f.db, config);
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.equal(text, await (await handleExport(request(), f.db, config)).text());
    const report = verifyExport(text);
    assert.equal(report.tables, 20);
    assert.equal(report.counts.jobs, '0');
    assert.equal(report.counts.candidates, '1');
    const records = text.trimEnd().split('\n').map(line => JSON.parse(line));
    for (const [table, field, value] of [
      ['app_users','password_hash','c'.repeat(64)], ['app_users','password_salt','d'.repeat(32)],
      ['candidates','skills_json',longJson], ['candidates','email',null],
      ['candidates','full_name','漢字 café 😀'], ['candidates','created_at',BigInt('9223372036854775807')],
      ['candidates','ai_summary','\u0000line\nsecond'],
    ]) {
      const metadata = records.find(r => r.kind === 'table' && r.table === table);
      const row = records.find(r => r.kind === 'row' && r.table === table);
      assert.equal(decodeCell(row.cells[metadata.columns.findIndex((c: {name:string}) => c.name === field)]), value);
    }
    assert.equal(f.statements.length, 90); // 45 SELECTs per export, within D1 Free's query bound.
    assert.equal(response.headers.get('content-disposition'), EXPORT_HEADERS['Content-Disposition']);
  } finally { f.sqlite.close(); }
});

void test('unexpected columns or tables abort; incomplete and corrupted exports are rejected', async () => {
  const f = await fixture();
  try {
    const text = await (await handleExport(request(), f.db, config)).text();
    assert.throws(() => verifyExport(text.slice(0, text.lastIndexOf('{"kind":"complete"'))));
    assert.throws(() => verifyExport(text.replace('"sourceCount":"1"', '"sourceCount":"2"')));
    const encodedHash = Buffer.from('c'.repeat(64)).toString('hex').toUpperCase();
    assert.ok(text.includes(encodedHash));
    assert.throws(() => verifyExport(text.replace(encodedHash, '64' + encodedHash.slice(2))));
    assert.throws(() => verifyExport(text + '{}\n'));
    f.sqlite.exec('ALTER TABLE candidates ADD COLUMN unexpected TEXT');
    assert.equal((await handleExport(request(), f.db, config)).status, 503);
  } finally { f.sqlite.close(); }
});

void test('invalid JSON stays byte-exact but offline verification rejects it', async () => {
  const f = await fixture();
  try {
    f.sqlite.prepare('INSERT INTO candidates (id,skills_json) VALUES (?,?)').run('invalid-json', '{broken');
    const response = await handleExport(request(), f.db, config);
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.throws(() => verifyExport(text));
  } finally { f.sqlite.close(); }
});

void test('numeric edges, blobs and primary-key ordering round trip without coercion', async () => {
  const f = await fixture();
  try {
    f.sqlite.prepare('INSERT INTO candidates (id,created_at,total_experience,ai_summary) VALUES (?,CAST(? AS INTEGER),?,?)')
      .run('z', '-9223372036854775808', 0.12345678901234568, new Uint8Array([0, 255, 1]));
    f.sqlite.prepare('INSERT INTO candidates (id) VALUES (?)').run('a');
    const response = await handleExport(request(), f.db, config);
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.equal(verifyExport(text).counts.candidates, '2');
    const records = text.trimEnd().split('\n').map(line => JSON.parse(line));
    const metadata = records.find(r => r.kind === 'table' && r.table === 'candidates');
    const rows = records.filter(r => r.kind === 'row' && r.table === 'candidates');
    const value = (index: number, name: string) => decodeCell(rows[index].cells[metadata.columns.findIndex((c: {name:string}) => c.name === name)]);
    assert.equal(value(0, 'id'), 'a');
    assert.equal(value(1, 'id'), 'z');
    assert.equal(value(1, 'created_at'), BigInt('-9223372036854775808'));
    assert.equal(value(1, 'total_experience'), 0.12345678901234568);
    assert.deepEqual(value(1, 'ai_summary'), Buffer.from([0, 255, 1]));
  } finally { f.sqlite.close(); }
});

void test('extra tables and unexpected types are rejected without exporting any rows', async () => {
  for (const sql of ['CREATE TABLE unexpected (id TEXT)', 'ALTER TABLE jobs ADD COLUMN unknown_field INTEGER']) {
    const f = await fixture();
    try {
      f.sqlite.exec(sql);
      const response = await handleExport(request(), f.db, config);
      assert.equal(response.status, 503);
      assert.equal(await response.text(), 'D1 export unavailable.');
      assert.equal(f.statements.length, 2);
    } finally { f.sqlite.close(); }
  }
});

void test('a reported database write or failed batch causes a sanitized failure', async () => {
  const f = await fixture();
  try {
    const db: D1Reader = { ...f.db, batch: async () => [{ success: true, results: [], meta: { rows_written: 1 } }] };
    assert.equal((await handleExport(request(), db, config)).status, 503);
  } finally { f.sqlite.close(); }
});

void test('downloader uses private new files, refuses overwrite and rejects incomplete mock downloads', async () => {
  const f = await fixture();
  try {
    const text = await (await handleExport(request(), f.db, config)).text();
    const parent = await mkdtemp(join(tmpdir(), 'd1-export-synthetic-'));
    const directory = join(parent, 'verified');
    const transport: typeof fetch = async (_input, init) => {
      assert.equal(init?.redirect, 'error');
      assert.equal(new Headers(init?.headers).get('x-d1-export-secret'), secret);
      return new Response(text, { headers: EXPORT_HEADERS });
    };
    const report = await downloadExport(directory, { session, secret }, transport);
    assert.equal(report.tables, 20);
    const path = join(directory, 'talentrank-d1.ndjson');
    assert.equal(await readFile(path, 'utf8'), text);
    await assert.rejects(downloadExport(directory, { session, secret }, transport));
    assert.equal(await readFile(path, 'utf8'), text);
    const incomplete = join(parent, 'incomplete');
    await assert.rejects(downloadExport(incomplete, { session, secret }, async () => new Response(text.slice(0,-100), { headers: EXPORT_HEADERS })));
    assert.deepEqual(await readdir(incomplete), ['talentrank-d1.ndjson.partial']);
  } finally { f.sqlite.close(); }
});
