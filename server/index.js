require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cookieParser = require('cookie-parser');
const multer = require('multer');

const authRoutes = require('./routes/auth');
const botsRoutes = require('./routes/bots');
const productsRoutes = require('./routes/products');
const ordersRoutes = require('./routes/orders');
const paymentsRoutes = require('./routes/payments');
const modelsRoutes = require('./routes/models');
const { authRequired } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Garante pasta de uploads
const UPLOAD_DIR = path.join(__dirname, '../public/uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + '-' + file.originalname.replace(/\s+/g, '_'));
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

app.use(express.static(path.join(__dirname, '../public')));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

// Disponibiliza o usuário logado (ou null) em todas as views
app.use((req, res, next) => {
  res.locals.user = req.user || null;
  next();
});

// Páginas públicas
app.get('/', (req, res) => res.render('index', { user: null }));
app.get('/register', (req, res) => res.render('register', { user: null }));
app.get('/login', (req, res) => res.render('login', { user: null }));

// Rotas de API (auth)
app.use('/api/auth', authRoutes);

// Rotas protegidas (precisam estar logado)
app.use('/api/bots', authRequired, botsRoutes);
app.use('/api/products', authRequired, productsRoutes);
app.use('/api/orders', authRequired, ordersRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/models', authRequired, modelsRoutes);

// Upload de imagem de produto
app.post('/api/products/upload-image', authRequired, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Nenhuma imagem enviada' });
  }
  res.json({ ok: true, image_url: `/uploads/${req.file.filename}` });
});

// Páginas protegidas
app.get('/dashboard', authRequired, (req, res) => {
  res.render('dashboard', { user: req.user });
});
app.get('/bots', authRequired, (req, res) => {
  res.render('bots', { user: req.user });
});
app.get('/models', authRequired, (req, res) => {
  res.render('models', { user: req.user });
});
app.get('/products', authRequired, (req, res) => {
  res.render('products', { user: req.user });
});
app.get('/orders', authRequired, (req, res) => {
  res.render('orders', { user: req.user });
});
app.get('/plans', authRequired, (req, res) => {
  res.render('plans', { user: req.user });
});
app.get('/payment/success', (req, res) => {
  res.render('payment-success', { user: req.user || null });
});
app.get('/payment/failure', (req, res) => {
  res.render('payment-failure', { user: req.user || null });
});
app.get('/payment/pending', (req, res) => {
  res.render('payment-pending', { user: req.user || null });
});
app.get('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/login');
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

const { init } = require('./db');
init().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
  });
}).catch((err) => {
  console.error('Erro ao inicializar banco de dados:', err);
  process.exit(1);
});
