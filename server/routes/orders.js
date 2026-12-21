const express = require('express');
const router = express.Router();
const { run, all: queryAll, get: queryOne } = require('../db');

// Listar pedidos do usuário logado
router.get('/', (req, res) => {
  try {
    const list = queryAll(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ orders: list });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar pedidos' });
  }
});

// Criar pedido (chamado pelo bot/webhook ou painel)
router.post('/', (req, res) => {
  const {
    customer_name, customer_phone, customer_cep, customer_address,
    product_id, product_name, quantity, freight_value, total_value, status
  } = req.body;

  if (!customer_name || !customer_phone) {
    return res.status(400).json({ error: 'Nome e telefone do cliente são obrigatórios' });
  }

  try {
    const result = run(
      `INSERT INTO orders (user_id, customer_name, customer_phone, customer_cep, customer_address,
       product_id, product_name, quantity, freight_value, total_value, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, customer_name, customer_phone, customer_cep || null,
       customer_address || null, product_id || null, product_name || null,
       parseInt(quantity) || 1, parseFloat(freight_value) || 0,
       parseFloat(total_value) || 0, status || 'pending']
    );
    res.json({ ok: true, orderId: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao criar pedido' });
  }
});

// Atualizar status do pedido
router.put('/:id/status', (req, res) => {
  const orderId = req.params.id;
  const { status } = req.body;

  const order = queryOne('SELECT * FROM orders WHERE id = ? AND user_id = ?', [orderId, req.user.id]);
  if (!order) {
    return res.status(404).json({ error: 'Pedido não encontrado' });
  }

  try {
    run('UPDATE orders SET status = ? WHERE id = ? AND user_id = ?', [status, orderId, req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar pedido' });
  }
});

// Obter um pedido específico
router.get('/:id', (req, res) => {
  try {
    const order = queryOne('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!order) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }
    res.json({ order });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar pedido' });
  }
});

module.exports = router;
