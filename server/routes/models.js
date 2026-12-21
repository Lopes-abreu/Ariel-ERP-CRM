const express = require('express');
const router = express.Router();
const { run, all: queryAll, get: queryOne } = require('../db');

// Listar provedores de modelo disponíveis
router.get('/providers', (req, res) => {
  try {
    const providers = queryAll('SELECT * FROM model_providers');
    res.json({ providers });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar provedores' });
  }
});

// Definir modelo de um bot específico (vinculado ao usuário logado)
router.post('/:botId', (req, res) => {
  const botId = req.params.botId;
  const { provider, model, api_key } = req.body;

  const bot = queryOne('SELECT * FROM bots WHERE id = ? AND user_id = ?', [botId, req.user.id]);
  if (!bot) {
    return res.status(404).json({ error: 'Bot não encontrado' });
  }

  try {
    const set = [];
    const params = [];
    if (provider) { set.push('model_provider = ?'); params.push(provider); }
    if (model) { set.push('model_name = ?'); params.push(model); }
    if (api_key) { set.push('api_key_encrypted = ?'); params.push(Buffer.from(api_key).toString('base64')); }

    params.push(botId, req.user.id);
    run(`UPDATE bots SET ${set.join(', ')} WHERE id = ? AND user_id = ?`, params);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao definir modelo' });
  }
});

module.exports = router;
