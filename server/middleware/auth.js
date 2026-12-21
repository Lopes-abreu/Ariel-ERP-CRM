const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

function authRequired(req, res, next) {
  const token = req.cookies.token;
  if (!token) {
    // Se for chamada de API, retorna 401. Se for navegação, redireciona ao login.
    if (req.path.startsWith('/api/') || req.accepts('json')) {
      return res.status(401).json({ error: 'Não autenticado' });
    }
    return res.redirect('/login');
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = { id: decoded.id, email: decoded.email, name: decoded.name };
    next();
  } catch (err) {
    res.clearCookie('token');
    if (req.path.startsWith('/api/') || req.accepts('json')) {
      return res.status(401).json({ error: 'Token inválido' });
    }
    return res.redirect('/login');
  }
}

function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

module.exports = { authRequired, generateToken, JWT_SECRET };
