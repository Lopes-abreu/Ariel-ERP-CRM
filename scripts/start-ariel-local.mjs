import { spawn, spawnSync } from 'node:child_process';
import { openSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
function launch(executable, args, cwd, name, env = process.env) {
  const log = openSync(resolve(root, '.runtime/' + name + '.log'), 'a');
  const child = spawn(executable, args, { cwd, env, detached: true, windowsHide: true, stdio: ['ignore', log, log] });
  child.unref();
}
async function healthy(url) {
  try { return (await fetch(url, { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; }
}
async function main() {
if (!existsSync(resolve(root, '.runtime/evolution/.env'))) throw Error('Execute a preparação da Evolution primeiro.');
if (!await healthy('http://127.0.0.1:3001/api/health')) {
  launch(resolve(root, 'backend/target/debug/chatbot-backend.exe'), [], resolve(root, 'backend'), 'ariel-backend', {
    ...process.env, PORT: '3001', DATABASE_PATH: resolve(root, 'server/database.sqlite'),
  });
}
if (!await healthy('http://127.0.0.1:5174/')) {
  launch(process.execPath, [resolve(root, 'frontend/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5174', '--strictPort'], resolve(root, 'frontend'), 'ariel-frontend');
}
const result = spawnSync(process.execPath, [resolve(root, 'scripts/start-evolution.mjs')], { cwd: root, stdio: 'inherit' });
if (result.status !== 0) throw Error('Falha ao iniciar Evolution.');
for (let i = 0; i < 30; i++) {
  if (await healthy('http://127.0.0.1:3001/api/health') && await healthy('http://127.0.0.1:5174/')) {
    console.log('Ariel disponível em http://127.0.0.1:5174');
    return;
  }
  await setTimeout(1000);
}
throw Error('Confira os logs locais em .runtime.');
}
await main();
