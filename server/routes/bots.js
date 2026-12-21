const express = require('express');
const router = express.Router();
const { run, all: queryAll, get: queryOne } = require('../db');

const toPublicBot = (doc) => {
  if (!doc) return null;
  const { api_key_encrypted, ...rest } = doc;
  return rest;
};

// Listar bots do usuário logado
router.get('/', (req, res) => {
  try {
    const list = queryAll(
      'SELECT * FROM bots WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ bots: list.map(toPublicBot) });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar bots' });
  }
});

// Criar / vincular um bot à conta
router.post('/', (req, res) => {
  const { name, whatsapp_instance, webhook_url, welcome_message } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Nome do bot é obrigatório' });
  }

  try {
    const result = run(
      `INSERT INTO bots (user_id, name, whatsapp_instance, webhook_url, welcome_message)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, name, whatsapp_instance || null, webhook_url || null,
       welcome_message || 'Olá! Como posso ajudar você hoje?']
    );
    res.json({ ok: true, botId: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao criar bot' });
  }
});

// Atualizar configurações de um bot
router.put('/:id', (req, res) => {
  const botId = req.params.id;
  const bot = queryOne('SELECT * FROM bots WHERE id = ? AND user_id = ?', [botId, req.user.id]);
  if (!bot) {
    return res.status(404).json({ error: 'Bot não encontrado' });
  }

  const {
    name, whatsapp_instance, webhook_url, welcome_message,
    model_provider, model_name, api_key, is_active
  } = req.body;

  const set = [];
  const params = [];
  const add = (col, val) => { if (val !== undefined) { set.push(`${col} = ?`); params.push(val); } };
  add('name', name);
  add('whatsapp_instance', whatsapp_instance);
  add('webhook_url', webhook_url);
  add('welcome_message', welcome_message);
  add('model_provider', model_provider);
  add('model_name', model_name);
  if (api_key) { set.push('api_key_encrypted = ?'); params.push(Buffer.from(api_key).toString('base64')); }
  if (is_active !== undefined) { set.push('is_active = ?'); params.push(is_active === true || is_active === 'true' ? 1 : 0); }

  if (set.length === 0) {
    return res.json({ ok: true });
  }

  params.push(botId, req.user.id);
  try {
    run(`UPDATE bots SET ${set.join(', ')} WHERE id = ? AND user_id = ?`, params);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar bot' });
  }
});

// Excluir bot
router.delete('/:id', (req, res) => {
  const botId = req.params.id;
  try {
    const result = run('DELETE FROM bots WHERE id = ? AND user_id = ?', [botId, req.user.id]);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Bot não encontrado' });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao excluir bot' });
  }
});

// Obter um bot específico
router.get('/:id', (req, res) => {
  try {
    const bot = queryOne('SELECT * FROM bots WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!bot) {
      return res.status(404).json({ error: 'Bot não encontrado' });
    }
    res.json({ bot: toPublicBot(bot) });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar bot' });
  }
});

module.exports = router;
