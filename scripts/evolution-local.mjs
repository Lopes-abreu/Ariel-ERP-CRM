import { readFileSync, existsSync, mkdirSync, cpSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import EmbeddedPostgres from '../.runtime/postgres/node_modules/embedded-postgres/dist/index.js';

const root = resolve(import.meta.dirname, '..');
const evolution = resolve(root, '.runtime/evolution');
const env = readFileSync(resolve(evolution, '.env'), 'utf8');
const uri = env.match(/^DATABASE_CONNECTION_URI=(.+)$/m)?.[1]?.trim();
if (!uri) throw Error('Configuração PostgreSQL ausente.');
const password = decodeURIComponent(new URL(uri).password);
const data = resolve(root, '.runtime/pgdata');
mkdirSync(resolve(root, '.runtime'), { recursive: true });
const pg = new EmbeddedPostgres({
  databaseDir: data, user: 'ariel', password, port: 5439,
  authMethod: 'scram-sha-256', persistent: true, autoRehydrateSymlinks: true,
  initdbFlags: ['--encoding=UTF8'],
  postgresFlags: ['-h', '127.0.0.1'],
});
let child;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  child?.kill();
  await pg.stop();
  process.exit();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
const stopFile = resolve(root, '.runtime/evolution-stop');
const monitor = setInterval(() => {
  if (existsSync(stopFile)) {
    clearInterval(monitor);
    unlinkSync(stopFile);
    stop();
  }
}, 1000);
monitor.unref();
try {
  if (!existsSync(resolve(data, 'PG_VERSION'))) await pg.initialise();
  await pg.start();
  const client = pg.getPgClient();
  await client.connect();
  const exists = await client.query("SELECT 1 FROM pg_database WHERE datname = 'evolution'");
  if (!exists.rowCount) await client.query('CREATE DATABASE evolution');
  await client.end();
  if (process.argv.includes('--prepare')) {
    const migrations = resolve(evolution, 'prisma/migrations');
    if (!existsSync(migrations)) cpSync(resolve(evolution, 'prisma/postgresql-migrations'), migrations, { recursive: true });
    const prisma = resolve(evolution, 'node_modules/prisma/build/index.js');
    for (const args of [
      ['generate', '--schema', 'prisma/postgresql-schema.prisma'],
      ['migrate', 'deploy', '--schema', 'prisma/postgresql-schema.prisma'],
    ]) {
      const result = spawnSync(process.execPath, [prisma, ...args], { cwd: evolution, stdio: 'inherit' });
      if (result.status !== 0) throw Error('Falha ao preparar Prisma.');
    }
    await pg.stop();
    process.exit(0);
  }
  child = spawn(process.execPath, [
    resolve(evolution, 'node_modules/tsx/dist/cli.mjs'), './src/main.ts',
  ], { cwd: evolution, stdio: 'inherit' });
  child.on('exit', stop);
} catch (error) {
  console.error(error.message || 'Falha ao iniciar serviços.');
  await pg.stop();
  process.exit(1);
}
