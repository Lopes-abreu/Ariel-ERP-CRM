const express = require('express');
const router = express.Router();
const { run, all: queryAll, get: queryOne } = require('../db');

// Listar produtos do usuário logado
router.get('/', (req, res) => {
  try {
    const list = queryAll(
      'SELECT * FROM products WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ products: list });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar produtos' });
  }
});

// Criar produto
router.post('/', (req, res) => {
  const { name, description, price, stock, category, image_url, is_active } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Nome do produto é obrigatório' });
  }

  try {
    const result = run(
      `INSERT INTO products (user_id, name, description, price, stock, category, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, name, description || null, parseFloat(price) || 0, parseInt(stock) || 0,
       category || null, image_url || null, is_active !== undefined ? (is_active === true || is_active === '1' ? 1 : 0) : 1]
    );
    res.json({ ok: true, productId: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao criar produto' });
  }
});

// Atualizar produto
router.put('/:id', (req, res) => {
  const productId = req.params.id;
  const product = queryOne('SELECT * FROM products WHERE id = ? AND user_id = ?', [productId, req.user.id]);
  if (!product) {
    return res.status(404).json({ error: 'Produto não encontrado' });
  }

  const { name, description, price, stock, category, image_url, is_active } = req.body;

  const set = [];
  const params = [];
  const add = (col, val) => { if (val !== undefined) { set.push(`${col} = ?`); params.push(val); } };
  add('name', name);
  add('description', description);
  add('price', price !== undefined ? parseFloat(price) : undefined);
  add('stock', stock !== undefined ? parseInt(stock) : undefined);
  add('category', category);
  add('image_url', image_url);
  add('is_active', is_active !== undefined ? (is_active === true || is_active === '1' ? 1 : 0) : undefined);

  if (set.length === 0) {
    return res.json({ ok: true });
  }

  params.push(productId, req.user.id);
  try {
    run(`UPDATE products SET ${set.join(', ')} WHERE id = ? AND user_id = ?`, params);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar produto' });
  }
});

// Excluir produto
router.delete('/:id', (req, res) => {
  const productId = req.params.id;
  try {
    const result = run('DELETE FROM products WHERE id = ? AND user_id = ?', [productId, req.user.id]);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao excluir produto' });
  }
});

// Obter um produto específico
router.get('/:id', (req, res) => {
  try {
    const product = queryOne('SELECT * FROM products WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!product) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }
    res.json({ product });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar produto' });
  }
});

module.exports = router;
