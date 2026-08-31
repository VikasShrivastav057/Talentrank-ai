import { createHash } from 'node:crypto';
import { createReadStream, existsSync, statSync, watch } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { basename, extname, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const site = (
  process.env.TALENTRANK_URL || 'https://talentrank-ai.vikas057.chatgpt.site'
).replace(/\/$/, '');
const email = process.env.TALENTRANK_EMAIL;
const password = process.env.TALENTRANK_PASSWORD;
const incoming = resolve(
  process.argv[2] ||
    process.env.TALENTRANK_FOLDER ||
    'C:\\RecruitmentAI\\IncomingResumes',
);
const supported = new Set(['.pdf', '.doc', '.docx', '.txt']);
const ignored = new Set(['.crdownload', '.part', '.tmp']);
const seen = new Set();
let paused = false;
let cookie = '';
const counters = { detected: 0, uploaded: 0, duplicates: 0, failed: 0 };

function contentType(path) {
  return (
    {
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx':
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.txt': 'text/plain',
    }[extname(path).toLowerCase()] || 'application/octet-stream'
  );
}

async function api(path, options = {}) {
  const response = await fetch(`${site}${path}`, {
    ...options,
    headers: { ...options.headers, ...(cookie ? { Cookie: cookie } : {}) },
  });
  if (response.headers.get('set-cookie'))
    cookie = response.headers.get('set-cookie').split(';')[0];
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

async function waitUntilComplete(path) {
  let previous = -1;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const current = (await stat(path)).size;
    if (current > 0 && current === previous) return;
    previous = current;
    await new Promise((resolveWait) => setTimeout(resolveWait, 750));
  }
  throw new Error('File did not finish downloading in time');
}

async function fingerprint(path) {
  const hash = createHash('sha256');
  await new Promise((resolveHash, reject) =>
    createReadStream(path)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', resolveHash)
      .on('error', reject),
  );
  return hash.digest('hex');
}

async function importResume(path) {
  const extension = extname(path).toLowerCase();
  if (paused || ignored.has(extension) || !supported.has(extension)) return;
  counters.detected += 1;
  const name = basename(path);
  try {
    await waitUntilComplete(path);
    const hash = await fingerprint(path);
    if (seen.has(hash)) {
      counters.duplicates += 1;
      console.log(`${name}  Duplicate (local fingerprint)`);
      return;
    }
    seen.add(hash);
    console.log(`${name}  Uploading...`);
    const bytes = await readFile(path);
    const body = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    );
    const data = await api(
      `/api/upload?jobId=${encodeURIComponent(activeJob.id)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': contentType(path),
          'X-File-Name': encodeURIComponent(name),
        },
        body,
      },
    );
    const result = data.results?.[0];
    if (result?.status === 'duplicate') {
      counters.duplicates += 1;
      console.log(
        `${name}  Duplicate · ${result.candidate || 'existing candidate'}`,
      );
      return;
    }
    if (result?.status !== 'processed')
      throw new Error(result?.error || 'Processing failed');
    counters.uploaded += 1;
    console.log(
      `${name}  Completed · ${result.candidate} · AI score ${result.score ?? 'not scored'}/100`,
    );
  } catch (error) {
    counters.failed += 1;
    console.error(
      `${name}  Failed · ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

if (!email || !password) {
  console.error(
    'Set TALENTRANK_EMAIL and TALENTRANK_PASSWORD before starting the assistant.',
  );
  process.exit(1);
}
if (!existsSync(incoming) || !statSync(incoming).isDirectory()) {
  console.error(`Folder not found: ${incoming}`);
  process.exit(1);
}

await api('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
const { jobs } = await api('/api/jobs');
if (!jobs?.length)
  throw new Error('Create a job in TalentRank AI before starting intake.');
const rl = createInterface({ input: stdin, output: stdout });
console.log('\nAI Resume Intake\n');
jobs.forEach((job, index) =>
  console.log(`${index + 1}. ${job.title} · ${job.client || 'Internal'}`),
);
const selected = Number(await rl.question('\nSelect active job number: ')) - 1;
const activeJob = jobs[selected] || jobs[0];
console.log(`\nConnected: ${site}`);
console.log(`Active job: ${activeJob.title}`);
console.log(`Watching: ${incoming}`);
console.log('Resume intake: ON');
console.log('Commands: pause, resume, status, quit\n');

for (const name of await readdir(incoming))
  void importResume(resolve(incoming, name));
const watcher = watch(incoming, (_event, name) => {
  if (name) void importResume(resolve(incoming, name));
});

for await (const command of rl) {
  const value = command.trim().toLowerCase();
  if (value === 'pause') {
    paused = true;
    console.log('Resume intake: OFF');
  } else if (value === 'resume') {
    paused = false;
    console.log('Resume intake: ON');
  } else if (value === 'status')
    console.log({
      connected: true,
      activeJob: activeJob.title,
      folder: incoming,
      paused,
      ...counters,
    });
  else if (value === 'quit') break;
}
watcher.close();
rl.close();
