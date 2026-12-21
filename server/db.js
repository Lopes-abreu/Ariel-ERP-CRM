const SQL = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'database.sqlite');
let db = null;

// Extrai nomes das colunas de um "SELECT * FROM <tabela>" via PRAGMA table_info
function columnNames(sql) {
  const m = String(sql).match(/FROM\s+([A-Za-z_][\w]*)/i);
  if (!m) return null;
  const table = m[1];
  try {
    const pragma = db.prepare(`PRAGMA table_info(${table})`);
    const cols = [];
    while (pragma.step()) {
      const row = pragma.get();
      cols.push(row[1]);
    }
    pragma.free();
    if (cols.length) return cols;
  } catch (e) { /* ignora */ }
  return null;
}

// Inicializa o sql.js (carrega o WASM uma única vez) e abre/cria o banco SQLite
async function init() {
  const relational = await SQL();
  const Database = relational.Database;
  if (fs.existsSync(DB_PATH)) {
    db = new Database(fs.readFileSync(DB_PATH));
  } else {
    db = new Database();
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      plan TEXT DEFAULT 'free',
      plan_status TEXT DEFAULT 'inactive',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL DEFAULT 'Meu Chatbot',
      whatsapp_instance TEXT,
      webhook_url TEXT,
      welcome_message TEXT,
      model_provider TEXT DEFAULT 'openai',
      model_name TEXT DEFAULT 'gpt-3.5-turbo',
      api_key_encrypted TEXT,
      is_active INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      category TEXT,
      image_url TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      customer_name TEXT,
      customer_phone TEXT,
      customer_cep TEXT,
      customer_address TEXT,
      product_id INTEGER,
      product_name TEXT,
      quantity INTEGER DEFAULT 1,
      freight_value REAL DEFAULT 0,
      total_value REAL DEFAULT 0,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      preference_id TEXT UNIQUE,
      payment_id TEXT,
      plan TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      mp_status TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS model_providers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      display_name TEXT NOT NULL,
      default_model TEXT,
      api_base_url TEXT
    );
  `);

  // Seed de provedores de modelo (somente se a tabela estiver vazia)
  const first = queryOne('SELECT COUNT(*) AS total FROM model_providers');
  const total = first ? Object.values(first)[0] : 0;
  if (total === 0) {
    run(`INSERT INTO model_providers (name, display_name, default_model, api_base_url) VALUES (?, ?, ?, ?)`,
      ['openai', 'OpenAI', 'gpt-3.5-turbo', 'https://api.openai.com/v1']);
    run(`INSERT INTO model_providers (name, display_name, default_model, api_base_url) VALUES (?, ?, ?, ?)`,
      ['anthropic', 'Anthropic (Claude)', 'claude-3-haiku-20240307', 'https://api.anthropic.com/v1']);
    run(`INSERT INTO model_providers (name, display_name, default_model, api_base_url) VALUES (?, ?, ?, ?)`,
      ['ollama', 'Ollama (local)', 'llama3', 'http://localhost:11434/v1']);
  }
}

// Persiste o banco em disco a cada escrita
function persist() {
  try {
    fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
  } catch (e) {
    console.error('Erro ao persistir banco:', e.message);
  }
}

// Retorna primeira linha como objeto (nomes de coluna via PRAGMA)
function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows[0] || undefined;
}

// Retorna todas as linhas como objetos
function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const cols = columnNames(sql);
  const rows = [];
  while (stmt.step()) {
    const vals = stmt.get();
    const obj = {};
    for (let i = 0; i < vals.length; i++) {
      obj[(cols && cols[i]) || `col_${i}`] = vals[i];
    }
    rows.push(obj);
  }
  stmt.free();
  return rows;
}

function run(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  while (stmt.step()) {}
  stmt.free();
  const idStmt = db.prepare('SELECT last_insert_rowid() AS id');
  idStmt.step();
  const lastId = idStmt.get()[0];
  idStmt.free();
  const chStmt = db.prepare('SELECT changes() AS c');
  chStmt.step();
  const changes = chStmt.get()[0];
  chStmt.free();
  persist();
  return { lastInsertRowid: lastId, changes };
}

function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

function verifyPassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

module.exports = { init, db, run, all: queryAll, get: queryOne, hashPassword, verifyPassword };
