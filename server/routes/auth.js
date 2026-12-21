const express = require('express');
const router = express.Router();
const { run, get: queryOne, hashPassword, verifyPassword } = require('../db');
const { generateToken } = require('../middleware/auth');

// Registrar conta
router.post('/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Preencha nome, email e senha' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres' });
  }

  try {
    const existing = queryOne('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'Email já cadastrado' });
    }

    const passwordHash = hashPassword(password);
    const result = run(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, passwordHash]
    );

    const token = generateToken({ id: result.lastInsertRowid, email, name });
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', path: '/' });
    return res.json({ ok: true, redirect: '/dashboard' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Erro ao criar conta' });
  }
});

// Login
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Preencha email e senha' });
  }

  try {
    const user = queryOne('SELECT * FROM users WHERE email = ?', [email]);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Email ou senha inválidos' });
    }

    const token = generateToken({ id: user.id, email: user.email, name: user.name });
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', path: '/' });
    return res.json({ ok: true, redirect: '/dashboard' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Erro ao fazer login' });
  }
});

module.exports = router;
