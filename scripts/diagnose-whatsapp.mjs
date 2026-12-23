import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import pg from '../.runtime/postgres/node_modules/pg/lib/index.js';

const env = Object.fromEntries(readFileSync('.runtime/evolution/.env', 'utf8').split(/\r?\n/)
  .filter(line => /^[A-Z_]+=/.test(line)).map(line => {
    const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)];
  }));
const db = new DatabaseSync('server/database.sqlite', { readOnly: true });
const bots = db.prepare('SELECT id,is_active,whatsapp_instance FROM bots').all();
db.close();
for (const bot of bots) {
  if (!bot.whatsapp_instance) { console.log({ bot: bot.id, ativo: !!bot.is_active, instancia: false }); continue; }
  const name = encodeURIComponent(bot.whatsapp_instance);
  const get = async path => {
    const response = await fetch('http://127.0.0.1:18080' + path, { headers: { apikey: env.AUTHENTICATION_API_KEY } });
    return { status: response.status, data: await response.json().catch(() => ({})) };
  };
  const connection = await get('/instance/connectionState/' + name);
  const hook = await get('/webhook/find/' + name);
  const h = hook.data;
  console.log({ bot: bot.id, ativo: !!bot.is_active, estado: connection.data.instance?.state,
    conexaoHttp: connection.status, webhookHttp: hook.status, webhookAtivo: h.enabled,
    destinoLocal: h.url === 'http://127.0.0.1:3001/api/whatsapp/evolution/webhook',
    cabecalho: !!h.headers?.['X-Ariel-Webhook-Secret'], eventos: h.events });
}
const client = new pg.Client({ connectionString: env.DATABASE_CONNECTION_URI });
await client.connect();
const rows = await client.query('SELECT key, "messageTimestamp" FROM "Message" ORDER BY "messageTimestamp" DESC LIMIT 12');
console.log('Tipos das mensagens recentes', rows.rows.map(r => ({
  origem: r.key?.remoteJid?.split('@')[1], alternativa: r.key?.remoteJidAlt?.split('@')[1],
  propria: r.key?.fromMe, horario: new Date(r.messageTimestamp * 1000).toISOString(),
})));
await client.end();
