import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const runtime = resolve(root, '.runtime/evolution');
const envPath = resolve(root, '.env');
const evolutionEnv = resolve(runtime, '.env');
const secret = () => randomBytes(32).toString('hex');
function updateEnv(path, values) {
  let content = existsSync(path) ? readFileSync(path, 'utf8') : '';
  for (const [key, value] of Object.entries(values)) {
    const pattern = new RegExp('^' + key + '=.*$', 'm');
    const line = key + '=' + value;
    content = pattern.test(content) ? content.replace(pattern, line) : content.trimEnd() + '\n' + line + '\n';
  }
  writeFileSync(path, content, 'utf8');
}
if (!existsSync(evolutionEnv)) {
  updateEnv(evolutionEnv, {
    SERVER_NAME: 'evolution', SERVER_TYPE: 'http', SERVER_PORT: '18080',
    SERVER_URL: 'http://127.0.0.1:18080',
    DATABASE_PROVIDER: 'postgresql',
    DATABASE_CONNECTION_URI: 'postgresql://ariel:' + secret() + '@127.0.0.1:5439/evolution?schema=public',
    DATABASE_CONNECTION_CLIENT_NAME: 'ariel',
    DATABASE_SAVE_DATA_INSTANCE: 'true', DATABASE_SAVE_DATA_NEW_MESSAGE: 'true',
    CACHE_REDIS_ENABLED: 'false', CACHE_LOCAL_ENABLED: 'true',
    AUTHENTICATION_API_KEY: secret(), AUTHENTICATION_EXPOSE_IN_FETCH_INSTANCES: 'false',
    TELEMETRY_ENABLED: 'false', CORS_ORIGIN: 'http://127.0.0.1:5174',
    LOG_LEVEL: 'ERROR,WARN,LOG', WEBHOOK_GLOBAL_ENABLED: 'false',
  });
}
updateEnv(evolutionEnv, { SERVER_PORT: '18080', SERVER_URL: 'http://127.0.0.1:18080', CORS_ORIGIN: '*' });
const config = Object.fromEntries(readFileSync(evolutionEnv, 'utf8').split(/\r?\n/)
  .filter(line => /^[A-Z_]+=/.test(line)).map(line => {
    const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)];
  }));
if (!config.AUTHENTICATION_API_KEY || !config.DATABASE_CONNECTION_URI) throw Error('Configuração Evolution incompleta.');
const rootEnv = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
if (!/^JWT_SECRET=.+$/m.test(rootEnv)) updateEnv(envPath, { JWT_SECRET: secret() });
const previousSecret = rootEnv.match(/^EVOLUTION_WEBHOOK_SECRET=(.+)$/m)?.[1]?.trim();
updateEnv(envPath, {
  EVOLUTION_API_URL: 'http://127.0.0.1:18080',
  EVOLUTION_API_KEY: config.AUTHENTICATION_API_KEY,
  ARIEL_PUBLIC_URL: 'http://127.0.0.1:3001',
  EVOLUTION_WEBHOOK_SECRET: previousSecret || secret(),
});
const main = resolve(runtime, 'src/main.ts');
const source = readFileSync(main, 'utf8');
const patched = source.replace('server.listen(httpServer.PORT,', "server.listen(httpServer.PORT, '127.0.0.1',");
if (patched !== source) writeFileSync(main, patched, 'utf8');
