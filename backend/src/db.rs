use rusqlite::{Connection, Result};
use std::sync::{Arc, Mutex};

pub type DbPool = Arc<Mutex<Connection>>;

pub fn init_db(path: &str) -> Result<DbPool> {
    let conn = Connection::open(path)?;
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            whatsapp TEXT NOT NULL DEFAULT '',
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
            instructions TEXT NOT NULL DEFAULT '',
            model_provider TEXT DEFAULT 'openai',
            model_name TEXT DEFAULT 'gpt-6-luna',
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
            amount REAL NOT NULL DEFAULT 0,
            status TEXT DEFAULT 'pending',
            created_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS whatsapp_messages (
            bot_id INTEGER NOT NULL,
            message_id TEXT NOT NULL,
            PRIMARY KEY (bot_id, message_id),
            FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS whatsapp_replies (
            bot_id INTEGER NOT NULL,
            message_id TEXT NOT NULL,
            phone TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (bot_id, message_id),
            FOREIGN KEY (bot_id) REFERENCES bots(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS stock_movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
            product_name TEXT NOT NULL,
            kind TEXT NOT NULL,
            quantity INTEGER NOT NULL CHECK(quantity > 0),
            unit_cents INTEGER NOT NULL CHECK(unit_cents >= 0),
            note TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_movements_user_date ON stock_movements(user_id, created_at);
        ",
    )?;
    let has_whatsapp = {
        let mut columns = conn.prepare("PRAGMA table_info(users)")?;
        let names = columns.query_map([], |row| row.get::<_, String>(1))?;
        names.collect::<Result<Vec<_>>>()?.iter().any(|name| name == "whatsapp")
    };
    if !has_whatsapp {
        conn.execute("ALTER TABLE users ADD COLUMN whatsapp TEXT NOT NULL DEFAULT ''", [])?;
    }
    let has_instructions = {
        let mut columns = conn.prepare("PRAGMA table_info(bots)")?;
        let names = columns.query_map([], |row| row.get::<_, String>(1))?;
        names.collect::<Result<Vec<_>>>()?.iter().any(|name| name == "instructions")
    };
    if !has_instructions {
        conn.execute("ALTER TABLE bots ADD COLUMN instructions TEXT NOT NULL DEFAULT ''", [])?;
    }
    Ok(Arc::new(Mutex::new(conn)))
}
