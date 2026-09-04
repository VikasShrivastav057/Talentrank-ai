import { mkdir, open, realpath, lstat, link, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { verifyFile } from './verify-d1-export.mjs';
import { MAX_EXPORT_BYTES } from '../lib/d1-export.ts';

const origin = 'https://talentrank-ai.vikas057.chatgpt.site';
export async function downloadExport(directory, credentials, transport = fetch) {
  if (!isAbsolute(directory) || !/^[a-f0-9]{64}$/.test(credentials.session ?? '') ||
      !/^v1\.\d{13}\.\d{13}\.[a-f0-9]{64}$/.test(credentials.secret ?? '')) throw new Error('Invalid export configuration.');
  const parent = await realpath(dirname(directory));
  const repo = await realpath(new URL('../', import.meta.url));
  const target = resolve(directory);
  if (target.toLowerCase().startsWith(repo.toLowerCase() + '/') || target.toLowerCase().startsWith(repo.toLowerCase() + '\\') ||
      target.toLowerCase() === repo.toLowerCase() || (await lstat(dirname(directory))).isSymbolicLink() ||
      parent.toLowerCase() !== resolve(dirname(directory)).toLowerCase()) throw new Error('Choose a private folder outside the repository.');
  // A new directory only: no existing folder's ACL or existing file is changed.
  await mkdir(target, { mode: 0o700 });
  if (process.platform === 'win32') {
    const sid = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    if (!/^S-1-5-[0-9-]+$/.test(sid)) throw new Error('Cannot restrict export folder.');
    execFileSync('icacls.exe', [target, '/inheritance:r', '/grant:r', '*' + sid + ':(OI)(CI)F'], { stdio: ['ignore', 'pipe', 'pipe'] });
  }
  const gate = credentials.gateCookie ?? '';
  if (/[\r\n]/.test(gate) || /talentrank_session\s*=/.test(gate)) throw new Error('Invalid gate cookie.');
  const response = await transport(origin + '/api/admin/d1-export', {
    method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(120000),
    headers: { Origin: origin, 'X-D1-Export-Secret': credentials.secret,
      Cookie: 'talentrank_session=' + credentials.session + (gate ? '; ' + gate : '') },
  });
  if (response.status !== 200 || response.redirected || !response.body ||
      !response.headers.get('content-type')?.startsWith('application/x-ndjson') ||
      !response.headers.get('cache-control')?.includes('no-store')) throw new Error('Export request rejected.');
  const partial = join(target, 'talentrank-d1.ndjson.partial');
  const final = join(target, 'talentrank-d1.ndjson');
  const file = await open(partial, 'wx', 0o600);
  let size = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_EXPORT_BYTES) throw new Error('Export exceeds safety bound.');
      await file.writeFile(value);
    }
    await file.sync();
  } catch {
    await reader.cancel().catch(() => {});
    throw new Error('Incomplete export retained as a restricted partial file.');
  } finally { await file.close(); }
  const summary = await verifyFile(partial);
  // link() fails if the final filename exists; rename() could overwrite it.
  await link(partial, final);
  await unlink(partial); // Remove only our verified temporary name, never existing data.
  return summary;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4 || process.argv[2] !== '--out-dir') throw new Error('Invalid arguments.');
    const result = await downloadExport(process.argv[3], {
      session: process.env.D1_EXPORT_SESSION, secret: process.env.D1_EXPORT_SECRET,
      gateCookie: process.env.D1_EXPORT_GATE_COOKIE,
    });
    console.log(JSON.stringify(result));
  } catch {
    console.error('Export download failed. Check authorization and the new private output directory. No credentials or row values are logged.');
    process.exitCode = 1;
  }
}
