import { spawn } from 'node:child_process';
import { openSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const envPath = resolve(root, '.runtime/evolution/.env');
if (!existsSync(envPath)) throw Error('Execute a preparação da Evolution primeiro.');
const key = readFileSync(envPath, 'utf8').match(/^AUTHENTICATION_API_KEY=(.+)$/m)?.[1]?.trim();
async function ready() {
  try {
    const response = await fetch('http://127.0.0.1:18080/instance/fetchInstances', {
      headers: { apikey: key }, signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch { return false; }
}
async function main() {
if (await ready()) {
  console.log('Evolution já está ativa.');
  return;
}
const log = openSync(resolve(root, '.runtime/evolution-local.log'), 'a');
const child = spawn(process.execPath, [resolve(root, 'scripts/evolution-local.mjs')], {
  cwd: root, detached: true, windowsHide: true, stdio: ['ignore', log, log],
});
writeFileSync(resolve(root, '.runtime/evolution-local.pid'), String(child.pid));
child.unref();
for (let i = 0; i < 90; i++) {
  await setTimeout(1000);
  if (await ready()) {
    console.log('Evolution disponível em http://127.0.0.1:18080');
    return;
  }
  try { process.kill(child.pid, 0); } catch { break; }
}
throw Error('Evolution não iniciou. Consulte .runtime/evolution-local.log.');
}
await main();
