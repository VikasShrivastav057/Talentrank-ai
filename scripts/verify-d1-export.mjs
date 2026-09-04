import { readFile, lstat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { EXPECTED, TABLES, MAX_EXPORT_BYTES, validateSchema } from '../lib/d1-export.ts';

const fail = () => { throw new Error('Export verification failed.'); };
const hash = value => createHash('sha256').update(value).digest('hex');
const integer = value => {
  if (typeof value !== 'string' || !/^-?(0|[1-9][0-9]*)$/.test(value) || BigInt(value).toString() !== value ||
      BigInt(value) < -(BigInt(2) ** BigInt(63)) || BigInt(value) >= BigInt(2) ** BigInt(63)) fail();
  return BigInt(value);
};
export function decodeCell(cell) {
  if (!Array.isArray(cell) || cell.length !== 2) fail();
  const [type, value] = cell;
  if (type === 'null') { if (value !== null) fail(); return null; }
  if (typeof value !== 'string') fail();
  if (type === 'integer') return integer(value);
  if (type === 'real') {
    if (!/^-?(?:[0-9]+\.[0-9]+|[0-9]+)(?:e[+-]?[0-9]+)?$/i.test(value) || !Number.isFinite(Number(value))) fail();
    return Number(value);
  }
  if (!['text', 'blob'].includes(type) || !/^(?:[0-9A-F]{2})*$/.test(value)) fail();
  const bytes = Buffer.from(value, 'hex');
  if (bytes.toString('hex').toUpperCase() !== value) fail();
  if (type === 'blob') return bytes;
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  if (Buffer.from(text, 'utf8').toString('hex').toUpperCase() !== value) fail();
  return text;
}
export function verifyExport(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  if (!bytes.length || bytes.length > MAX_EXPORT_BYTES) fail();
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  if (!Buffer.from(text, 'utf8').equals(bytes) || !text.endsWith('\n')) fail();
  const lines = text.slice(0, -1).split('\n');
  let position = 0;
  const take = () => { if (position >= lines.length) fail(); return JSON.parse(lines[position++]); };
  const manifest = take();
  if (manifest.kind !== 'manifest' || manifest.format !== 'talentrank-d1' || manifest.version !== 1 ||
      manifest.encoding !== 'sqlite-tagged-hex-v1' || manifest.consistency !== 'single-d1-batch' ||
      manifest.source?.project !== 'appgprj_6a95c61148908191964608f34a84e4be' || manifest.source?.binding !== 'DB' ||
      JSON.stringify(manifest.tables) !== JSON.stringify(TABLES)) fail();
  /** @type {Record<string, string>} */
  const counts = {};
  const schema = [];
  let total = BigInt(0);
  for (const table of TABLES) {
    const start = position;
    const metadata = take();
    const columns = [...EXPECTED[table]].sort((a, b) => a.name.localeCompare(b.name, 'en'));
    if (metadata.kind !== 'table' || metadata.table !== table || JSON.stringify(metadata.columns) !== JSON.stringify(columns) ||
        !Array.isArray(metadata.schema) || metadata.schema.some(c => c.table_name !== table)) fail();
    schema.push(...metadata.schema);
    const count = integer(metadata.sourceCount);
    if (count < BigInt(0) || count > BigInt(10000)) fail();
    const pkIndex = columns.findIndex(c => c.pk === 1);
    let previousKey;
    for (let i = BigInt(0); i < count; i++) {
      const row = take();
      if (row.kind !== 'row' || row.table !== table || !Array.isArray(row.cells) || row.cells.length !== columns.length) fail();
      const values = row.cells.map(decodeCell);
      if (row.cells[pkIndex][0] !== 'text') fail();
      const key = Buffer.from(row.cells[pkIndex][1], 'hex');
      if (previousKey && Buffer.compare(previousKey, key) >= 0) fail();
      previousKey = key;
      for (const [index, column] of columns.entries()) {
        if (column.name.endsWith('_json') && values[index] !== null) {
          if (typeof values[index] !== 'string') fail();
          JSON.parse(values[index]); // Validation only; original bytes remain untouched.
        }
      }
    }
    const endPosition = position;
    const end = take();
    if (end.kind !== 'table-end' || end.table !== table || end.count !== metadata.sourceCount ||
        end.sha256 !== hash(lines.slice(start, endPosition).join('\n') + '\n')) fail();
    counts[table] = count.toString();
    total += count;
  }
  validateSchema(schema);
  const trailerPosition = position;
  const trailer = take();
  if (trailer.kind !== 'complete' || trailer.version !== 1 || trailer.tables !== 20 || trailer.rows !== total.toString() ||
      trailer.sha256 !== hash(lines.slice(0, trailerPosition).join('\n') + '\n') || position !== lines.length) fail();
  return { verified: true, tables: 20, rows: total.toString(), counts };
}
export async function verifyFile(path) {
  const info = await lstat(path);
  if (!info.isFile() || info.isSymbolicLink() || info.size > MAX_EXPORT_BYTES) fail();
  return verifyExport(await readFile(path));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) fail();
    console.log(JSON.stringify(await verifyFile(process.argv[2])));
  } catch {
    console.error('Export verification failed. No row values or credentials are logged.');
    process.exitCode = 1;
  }
}
