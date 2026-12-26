#!/usr/bin/env bun
/**
 * PharmaFlow one-command local setup.
 *
 *   bun run setup            full setup (safe to re-run)
 *   bun run setup --yes      don't ask before wiping the database with demo data
 *   bun run setup --no-seed  set up an empty database (no demo data)
 *   bun run demo:reset       wipe the local database and reload demo data
 *
 * Steps: check tools → install deps → create .env files (with generated secrets)
 *        → start PostgreSQL in Docker → generate Prisma client → migrate → seed.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const args = new Set(process.argv.slice(2));
const ONLY_SEED = args.has('--reset');
const ASSUME_YES = args.has('--yes') || args.has('-y');
const SKIP_SEED = args.has('--no-seed');

const c = {
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
  red: (s: string) => `\x1b[31m${s}\x1b[0m`,
  dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
};

let stepNo = 0;
const step = (msg: string) => console.log(`\n${c.bold(`[${++stepNo}]`)} ${msg}`);
const ok = (msg: string) => console.log(`    ${c.green('✓')} ${msg}`);
const warn = (msg: string) => console.log(`    ${c.yellow('!')} ${msg}`);
const fail = (msg: string): never => {
  console.error(`\n${c.red('✗')} ${msg}`);
  process.exit(1);
};

function run(cmd: string[], opts: { cwd?: string; quiet?: boolean } = {}): boolean {
  const res = Bun.spawnSync(cmd, {
    cwd: opts.cwd ?? ROOT,
    stdout: opts.quiet ? 'pipe' : 'inherit',
    stderr: opts.quiet ? 'pipe' : 'inherit',
    env: process.env,
  });
  return res.exitCode === 0;
}

const has = (bin: string) => Bun.which(bin) !== null;

function confirm(question: string): boolean {
  if (ASSUME_YES) return true;
  const answer = prompt(`    ${question} [y/N]`);
  return /^y(es)?$/i.test(answer?.trim() ?? '');
}

/** Copy .env.example → .env.local, replacing placeholder secrets. */
function ensureEnv(dir: string, transform?: (s: string) => string) {
  const example = join(ROOT, dir, '.env.example');
  const target = join(ROOT, dir, '.env.local');
  if (existsSync(target)) {
    ok(`${dir}/.env.local already exists — left unchanged`);
    return;
  }
  let content = readFileSync(example, 'utf8');
  if (transform) content = transform(content);
  writeFileSync(target, content);
  ok(`created ${dir}/.env.local`);
}

const secret = () => randomBytes(48).toString('base64url');

async function waitForPostgres(timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (run(['docker', 'exec', 'pharmaflow-postgres', 'pg_isready', '-U', 'pharmaflow'], { quiet: true })) return;
    await Bun.sleep(1000);
  }
  fail('PostgreSQL did not become ready in time. Check `docker compose logs postgres`.');
}

function seed() {
  step('Loading demo data');
  warn('This DELETES all data in the database from packages/database/.env.local');
  if (!confirm('Continue?')) {
    warn('Skipped demo data. Run `bun run demo:reset` any time.');
    return;
  }
  if (!run(['bun', 'run', 'db:seed'], { cwd: join(ROOT, 'packages/database') })) fail('Seeding failed.');
  ok('demo data loaded');
}

// ─── main ───────────────────────────────────────────────────────────────────

console.log(c.bold('\nPharmaFlow setup\n'));

if (ONLY_SEED) {
  seed();
  process.exit(0);
}

step('Checking tools');
if (!has('docker')) fail('Docker is required for the local database: https://docs.docker.com/get-docker/');
if (!run(['docker', 'info'], { quiet: true })) fail('Docker is installed but not running. Start Docker Desktop and retry.');
ok(`bun ${Bun.version}`);
ok('docker is running');

step('Installing dependencies');
if (!run(['bun', 'install'])) fail('bun install failed.');

step('Creating environment files');
ensureEnv('packages/database');
ensureEnv('apps/api', (s) =>
  s.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret()}`).replace(/^JWT_REFRESH_SECRET=.*$/m, `JWT_REFRESH_SECRET=${secret()}`)
);
ensureEnv('apps/web');

step('Starting PostgreSQL (docker compose)');
if (!run(['docker', 'compose', 'up', '-d'])) fail('docker compose up failed. Is port 5432 already in use?');
await waitForPostgres();
ok('PostgreSQL is ready on localhost:5432');

step('Preparing the database');
const db = join(ROOT, 'packages/database');
if (!run(['bun', 'run', 'db:generate'], { cwd: db })) fail('prisma generate failed.');
if (!run(['bunx', 'dotenv', '-e', '.env.local', '--', 'prisma', 'migrate', 'deploy'], { cwd: db })) fail('Migrations failed.');
ok('schema is up to date');

if (!SKIP_SEED) seed();

console.log(`
${c.green(c.bold('All set!'))}

  Start the app:   ${c.bold('bun run dev')}
  Web:             http://localhost:3000
  API:             http://localhost:4000

  Login:           admin@pharmaflow.demo / Demo@12345
  ${c.dim('(other roles: sales@, production@, accounts@, viewer@pharmaflow.demo)')}
`);
