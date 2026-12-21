const express = require('express');
const router = express.Router();
const { run, all: queryAll, get: queryOne } = require('../db');
const { authRequired } = require('../middleware/auth');

const mp = require('mercadopago');

// Configura o Mercado Pago com o access token do ambiente
if (process.env.MP_ACCESS_TOKEN) {
  mp.configure({ access_token: process.env.MP_ACCESS_TOKEN });
}

// Criar preferência de pagamento para um plano
router.post('/checkout', authRequired, async (req, res) => {
  const { plan } = req.body;

  const plans = {
    initial: { title: 'Plano Inicial', amount: 39.99 },
    top: { title: 'Plano Top', amount: 69.99 },
  };

  const selected = plans[plan];
  if (!selected) {
    return res.status(400).json({ error: 'Plano inválido' });
  }

  try {
    const preference = {
      items: [
        {
          title: selected.title,
          quantity: 1,
          unit_price: selected.amount,
          currency_id: 'BRL',
        },
      ],
      payer: {
        email: req.user.email,
        name: req.user.name,
      },
      back_urls: {
        success: `${process.env.BASE_URL || 'http://localhost:3000'}/pagamento/sucesso`,
        failure: `${process.env.BASE_URL || 'http://localhost:3000'}/pagamento/falha`,
        pending: `${process.env.BASE_URL || 'http://localhost:3000'}/pagamento/pendente`,
      },
      auto_return: 'approved',
      external_reference: `user_${req.user.id}_plan_${plan}`,
    };

    const response = await mp.preferences.create(preference);

    // Salva o pagamento como pendente
    const result = run(
      `INSERT INTO payments (user_id, preference_id, plan, amount, status)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, response.body.id, plan, selected.amount, 'pending']
    );

    res.json({
      ok: true,
      init_point: response.body.init_point,
      preference_id: response.body.id,
      paymentId: result.lastInsertRowid,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao criar preferência de pagamento' });
  }
});

// Webhook do Mercado Pago (notificações de pagamento)
router.post('/webhook', async (req, res) => {
  try {
    const { type, data } = req.body;

    if (type === 'payment') {
      const paymentId = data.id;

      // Consulta o pagamento no Mercado Pago para confirmar
      const payment = await mp.payment.get(paymentId);
      const paymentData = payment.body;

      const externalRef = paymentData.external_reference || '';
      const match = externalRef.match(/user_(\d+)_plan_(initial|top)/);

      if (!match) {
        return res.status(200).json({ received: true });
      }

      const userId = parseInt(match[1]);
      const plan = match[2];
      const status = paymentData.status; // approved, rejected, pending
      const mpStatus = paymentData.status_detail;

      // Atualiza ou insere registro de pagamento
      const existing = queryOne('SELECT * FROM payments WHERE payment_id = ?', [paymentId]);
      if (existing) {
        run(
          `UPDATE payments SET status = ?, mp_status = ?, updated_at = datetime('now') WHERE payment_id = ?`,
          [status, mpStatus, paymentId]
        );
      } else {
        run(
          `INSERT INTO payments (user_id, payment_id, plan, amount, status, mp_status)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [userId, paymentId, plan, paymentData.transaction_amount || 0, status, mpStatus]
        );
      }

      // Se aprovado, libera o plano do usuário automaticamente
      if (status === 'approved') {
        run(
          `UPDATE users SET plan = ?, plan_status = 'active' WHERE id = ?`,
          [plan, userId]
        );
      }

      return res.status(200).json({ received: true });
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro no webhook' });
  }
});

// Listar pagamentos do usuário logado
router.get('/', authRequired, (req, res) => {
  try {
    const list = queryAll(
      'SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ payments: list });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar pagamentos' });
  }
});

// Obter plano atual do usuário
router.get('/plan', authRequired, (req, res) => {
  try {
    const user = queryOne('SELECT id, plan, plan_status FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    res.json({ plan: user.plan, plan_status: user.plan_status });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao obter plano' });
  }
});

module.exports = router;
