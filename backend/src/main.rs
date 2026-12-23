mod auth;
mod db;
mod inventory;
mod ai;
mod whatsapp;

use axum::{
    extract::{Path, State},
    http::StatusCode,
    routing::{get, post, put},
    Json, Router,
};
use bcrypt::{hash, verify, DEFAULT_COST};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::env;
use tower_http::cors::{Any, CorsLayer};

use auth::{create_token, AuthUser};
use db::DbPool;
use ai::ChatMessage;

#[derive(Clone)]
pub struct AppState {
    pub db: DbPool,
    pub jwt_secret: String,
}

#[derive(Deserialize)]
struct RegisterReq {
    name: String,
    email: String,
    password: String,
}

#[derive(Deserialize)]
struct LoginReq {
    email: String,
    password: String,
}

#[derive(Deserialize)]
struct ProfileReq {
    name: String,
    email: String,
    whatsapp: String,
    current_password: Option<String>,
    new_password: Option<String>,
}

#[derive(Deserialize)]
struct SubscribeReq {
    plan: String,
}

#[derive(Deserialize)]
struct AiChatReq {
    message: String,
    #[serde(default)]
    history: Vec<ChatMessage>,
}

#[derive(Serialize, Deserialize)]
struct BotDto {
    id: Option<i64>,
    name: String,
    whatsapp_instance: Option<String>,
    webhook_url: Option<String>,
    welcome_message: Option<String>,
    #[serde(default)]
    instructions: Option<String>,
    is_active: Option<i64>,
}

#[derive(Serialize, Deserialize)]
struct ProductDto {
    id: Option<i64>,
    name: String,
    description: Option<String>,
    price: f64,
    stock: i64,
    category: Option<String>,
    image_url: Option<String>,
    is_active: Option<i64>,
}

#[derive(Serialize)]
struct OrderDto {
    id: i64,
    customer_name: Option<String>,
    customer_phone: Option<String>,
    product_name: Option<String>,
    quantity: i64,
    freight_value: f64,
    total_value: f64,
    status: String,
    created_at: String,
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();

    let port = env::var("PORT").unwrap_or_else(|_| "3001".to_string());
    let db_path = env::var("DATABASE_PATH").unwrap_or_else(|_| "../server/database.sqlite".to_string());
    let jwt_secret = env::var("JWT_SECRET").unwrap_or_else(|_| "dev_secret_change_me".to_string());

    let pool = db::init_db(&db_path).expect("Falha ao inicializar SQLite");

    let state = AppState {
        db: pool,
        jwt_secret,
    };

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/auth/register", post(register))
        .route("/api/auth/login", post(login))
        .route("/api/auth/me", get(me))
        .route("/api/auth/profile", put(update_profile))
        .route("/api/plans", get(list_plans))
        .route("/api/plans/subscribe", post(subscribe_plan))
        .route("/api/bots", get(list_bots).post(create_bot))
        .route("/api/bots/:id", put(whatsapp::update_bot).delete(delete_bot))
        .route("/api/bots/:id/connect", post(whatsapp::connect))
        .route("/api/bots/:id/connection", get(whatsapp::connection))
        .route("/api/whatsapp/evolution/webhook", post(whatsapp::webhook))
        .route("/api/whatsapp/evolution/status", get(whatsapp::status))
        .route("/api/products", get(list_products).post(create_product))
        .route("/api/products/:id", put(update_product).delete(delete_product))
        .route("/api/orders", get(list_orders))
        .route("/api/movements", get(inventory::list).post(inventory::create))
        .route("/api/dashboard", get(inventory::dashboard))
        .route("/api/ai/chat", post(ai_chat))
        .layer(cors)
        .with_state(state);

    let addr = format!("0.0.0.0:{}", port);
    println!("Backend Rust (Axum) rodando em http://{}", addr);
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok", "backend": "rust-axum" }))
}

async fn register(
    State(state): State<AppState>,
    Json(body): Json<RegisterReq>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let password_hash = hash(&body.password, DEFAULT_COST).map_err(|_| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": "Erro ao gerar hash da senha" })),
        )
    })?;

    let conn = state.db.lock().unwrap();
    conn.execute(
        "INSERT INTO users (name, email, password_hash, plan, plan_status) VALUES (?1, ?2, ?3, 'free', 'inactive')",
        (&body.name, &body.email, &password_hash),
    )
    .map_err(|_| {
        (
            StatusCode::CONFLICT,
            Json(json!({ "error": "E-mail já cadastrado" })),
        )
    })?;

    let user_id = conn.last_insert_rowid();
    let token = create_token(user_id, &body.email, &state.jwt_secret).unwrap();

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "token": token,
            "user": {
                "id": user_id,
                "name": body.name,
                "email": body.email,
                "plan": "free",
                "plan_status": "inactive",
                "whatsapp": ""
            }
        })),
    ))
}

async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginReq>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let conn = state.db.lock().unwrap();
    let row = conn
        .query_row(
            "SELECT id, name, email, password_hash, plan, plan_status FROM users WHERE email = ?1",
            [&body.email],
            |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, String>(3)?,
                    r.get::<_, String>(4)?,
                    r.get::<_, String>(5)?,
                ))
            },
        )
        .map_err(|_| {
            (
                StatusCode::UNAUTHORIZED,
                Json(json!({ "error": "Credenciais inválidas" })),
            )
        })?;

    let valid = verify(&body.password, &row.3).unwrap_or(false);
    if !valid {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "error": "Credenciais inválidas" })),
        ));
    }

    let token = create_token(row.0, &row.2, &state.jwt_secret).unwrap();
    Ok(Json(json!({
        "token": token,
        "user": {
            "id": row.0,
            "name": row.1,
            "email": row.2,
            "plan": row.4,
            "plan_status": row.5,
            "whatsapp": conn.query_row("SELECT whatsapp FROM users WHERE id = ?1", [row.0], |r| r.get::<_, String>(0)).unwrap_or_default()
        }
    })))
}

async fn me(user: AuthUser) -> Json<AuthUser> {
    Json(user)
}

async fn update_profile(
    State(state): State<AppState>,
    user: AuthUser,
    Json(body): Json<ProfileReq>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let bad = |message: &str| (StatusCode::BAD_REQUEST, Json(json!({ "error": message })));
    let name = body.name.trim();
    let email = body.email.trim().to_lowercase();
    let whatsapp = body.whatsapp.chars().filter(|c| c.is_ascii_digit()).collect::<String>();
    let parts = email.split('@').collect::<Vec<_>>();
    if name.is_empty() || name.chars().count() > 120 {
        return Err(bad("Informe um nome válido."));
    }
    if parts.len() != 2 || parts[0].is_empty() || !parts[1].contains('.') || email.contains(char::is_whitespace) || email.len() > 254 {
        return Err(bad("Informe um e-mail válido."));
    }
    if !whatsapp.is_empty() && !(10..=15).contains(&whatsapp.len()) {
        return Err(bad("Informe o WhatsApp com DDD, incluindo o código do país se necessário."));
    }
    let new_password = body.new_password.as_deref().filter(|p| !p.is_empty());
    if new_password.is_some_and(|p| p.len() < 8 || p.len() > 72) {
        return Err(bad("A nova senha deve ter entre 8 e 72 bytes."));
    }
    let conn = state.db.lock().unwrap();
    let password_hash: String = conn.query_row(
        "SELECT password_hash FROM users WHERE id = ?1", [user.id], |r| r.get(0)
    ).map_err(|_| (StatusCode::UNAUTHORIZED, Json(json!({ "error": "Usuário não encontrado." }))))?;
    if email != user.email.to_lowercase() || new_password.is_some() {
        if !verify(body.current_password.as_deref().unwrap_or(""), &password_hash).unwrap_or(false) {
            return Err((StatusCode::FORBIDDEN, Json(json!({ "error": "Informe a senha atual para alterar e-mail ou senha." }))));
        }
    }
    let next_hash = match new_password {
        Some(p) => hash(p, DEFAULT_COST).map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": "Erro ao salvar senha." }))))?,
        None => password_hash,
    };
    conn.execute(
        "UPDATE users SET name = ?1, email = ?2, whatsapp = ?3, password_hash = ?4 WHERE id = ?5",
        (name, &email, &whatsapp, &next_hash, user.id)
    ).map_err(|err| {
        if matches!(err, rusqlite::Error::SqliteFailure(ref e, _) if e.code == rusqlite::ErrorCode::ConstraintViolation) {
            (StatusCode::CONFLICT, Json(json!({ "error": "E-mail já cadastrado." })))
        } else {
            (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": "Erro ao salvar perfil." })))
        }
    })?;
    let token = create_token(user.id, &email, &state.jwt_secret)
        .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": "Erro ao atualizar sessão." }))))?;
    Ok(Json(json!({ "token": token, "user": {
        "id": user.id, "name": name, "email": email, "whatsapp": whatsapp,
        "plan": user.plan, "plan_status": user.plan_status
    }})))
}

async fn list_plans() -> Json<Value> {
    Json(json!([
        {
            "id": "free",
            "name": "Gratuito",
            "price": 0.0,
            "features": ["1 Bot básico", "Catálogo até 10 produtos", "Sem IA Integrada"]
        },
        {
            "id": "pro",
            "name": "Pro",
            "price": 49.90,
            "features": ["Até 3 Bots", "Produtos ilimitados", "Cálculo de frete", "Sem IA Integrada"]
        },
        {
            "id": "top",
            "name": "Top",
            "price": 99.90,
            "highlight": true,
            "features": ["Bots ilimitados", "Produtos ilimitados", "IA integrada", "Suporte prioritário"]
        }
    ]))
}

async fn subscribe_plan(
    State(state): State<AppState>,
    user: AuthUser,
    Json(body): Json<SubscribeReq>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let plan = body.plan.to_lowercase();
    if !["free", "pro", "top"].contains(&plan.as_str()) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Plano inválido" })),
        ));
    }

    let status = if plan == "free" { "inactive" } else { "active" };
    let conn = state.db.lock().unwrap();
    conn.execute(
        "UPDATE users SET plan = ?1, plan_status = ?2 WHERE id = ?3",
        (&plan, status, user.id),
    )
    .map_err(|_| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": "Erro ao atualizar plano" })),
        )
    })?;

    Ok(Json(json!({
        "message": format!("Plano atualizado para {}", plan),
        "plan": plan,
        "plan_status": status
    })))
}

async fn ai_chat(
    State(_state): State<AppState>,
    user: AuthUser,
    Json(body): Json<AiChatReq>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if user.plan.to_lowercase() != "top" || user.plan_status.to_lowercase() != "active" {
        return Err((
            StatusCode::FORBIDDEN,
            Json(json!({
                "error": "A IA está disponível exclusivamente no plano Top ativo.",
                "required_plan": "top"
            })),
        ));
    }

    let mut messages = body.history;
    if messages.is_empty() {
        messages.push(ChatMessage {
            role: "system".to_string(),
            content: "Você é um assistente de vendas inteligente para loja no WhatsApp.".to_string(),
        });
    }
    messages.push(ChatMessage {
        role: "user".to_string(),
        content: body.message,
    });

    let reply = ai::chat(messages)
        .await
        .map_err(|e| (StatusCode::BAD_GATEWAY, Json(json!({ "error": e }))))?;

    Ok(Json(json!({
        "reply": reply,
        "model": ai::MODEL,
        "provider": ai::PROVIDER
    })))
}

async fn list_bots(State(state): State<AppState>, user: AuthUser) -> Json<Vec<BotDto>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, whatsapp_instance, webhook_url, welcome_message, model_provider, model_name, is_active, instructions FROM bots WHERE user_id = ?1 ORDER BY id DESC")
        .unwrap();
    let rows = stmt
        .query_map([user.id], |r| {
            Ok(BotDto {
                id: Some(r.get(0)?),
                name: r.get(1)?,
                whatsapp_instance: r.get(2)?,
                webhook_url: r.get(3)?,
                welcome_message: r.get(4)?,
                is_active: r.get(7)?,
                instructions: r.get(8)?,
            })
        })
        .unwrap();

    Json(rows.filter_map(Result::ok).collect())
}

async fn create_bot(
    State(state): State<AppState>,
    user: AuthUser,
    Json(body): Json<BotDto>,
) -> (StatusCode, Json<Value>) {
    let conn = state.db.lock().unwrap();
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM bots WHERE user_id=?1", [user.id], |r| r.get(0)).unwrap_or(0);
    if count > 0 {
        return (StatusCode::CONFLICT, Json(json!({ "error": "Esta conta já possui um chatbot. Edite a configuração existente." })));
    }
    conn.execute(
        "INSERT INTO bots (user_id, name, whatsapp_instance, webhook_url, welcome_message, model_provider, model_name, is_active, instructions) VALUES (?1, ?2, NULL, NULL, ?3, ?4, ?5, ?6, ?7)",
        (
            user.id,
            &body.name,
            &body.welcome_message,
            ai::PROVIDER,
            ai::MODEL,
            body.is_active.unwrap_or(1),
            body.instructions.as_deref().unwrap_or(""),
        ),
    )
    .unwrap();
    let id = conn.last_insert_rowid();
    (StatusCode::CREATED, Json(json!({ "id": id })))
}

async fn delete_bot(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<i64>,
) -> StatusCode {
    let conn = state.db.lock().unwrap();
    conn.execute("DELETE FROM bots WHERE id = ?1 AND user_id = ?2", (id, user.id))
        .unwrap();
    StatusCode::NO_CONTENT
}

async fn list_products(State(state): State<AppState>, user: AuthUser) -> Json<Vec<ProductDto>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, description, price, stock, category, image_url, is_active FROM products WHERE user_id = ?1 ORDER BY id DESC")
        .unwrap();
    let rows = stmt
        .query_map([user.id], |r| {
            Ok(ProductDto {
                id: Some(r.get(0)?),
                name: r.get(1)?,
                description: r.get(2)?,
                price: r.get(3)?,
                stock: r.get(4)?,
                category: r.get(5)?,
                image_url: r.get(6)?,
                is_active: r.get(7)?,
            })
        })
        .unwrap();

    Json(rows.filter_map(Result::ok).collect())
}

async fn create_product(
    State(state): State<AppState>,
    user: AuthUser,
    Json(body): Json<ProductDto>,
) -> (StatusCode, Json<Value>) {
    if body.name.trim().is_empty() || body.stock < 0 || body.stock > 1_000_000_000
        || !body.price.is_finite() || body.price < 0.0 || body.price > 1_000_000_000.0 {
        return (StatusCode::BAD_REQUEST, Json(json!({ "error": "Confira os dados do produto." })));
    }
    let mut conn = state.db.lock().unwrap();
    let tx = conn.transaction().unwrap();
    tx.execute(
        "INSERT INTO products (user_id, name, description, price, stock, category, image_url, is_active) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        (
            user.id,
            &body.name,
            &body.description,
            body.price,
            body.stock,
            &body.category,
            &body.image_url,
            body.is_active.unwrap_or(1),
        ),
    )
    .unwrap();
    let id = tx.last_insert_rowid();
    if body.stock > 0 {
        tx.execute("INSERT INTO stock_movements(user_id,product_id,product_name,kind,quantity,unit_cents,note) VALUES (?1,?2,?3,'initial',?4,0,'Saldo inicial do produto')",
            (user.id, id, &body.name, body.stock)).unwrap();
    }
    tx.commit().unwrap();
    (
        StatusCode::CREATED,
        Json(json!({ "id": id })),
    )
}

async fn update_product(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<i64>,
    Json(body): Json<ProductDto>,
) -> StatusCode {
    let conn = state.db.lock().unwrap();
    conn.execute(
        "UPDATE products SET name = ?1, description = ?2, price = ?3, category = ?4, image_url = ?5, is_active = ?6 WHERE id = ?7 AND user_id = ?8",
        (
            &body.name,
            &body.description,
            body.price,
            &body.category,
            &body.image_url,
            body.is_active.unwrap_or(1),
            id,
            user.id,
        ),
    )
    .unwrap();
    StatusCode::OK
}

async fn delete_product(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<i64>,
) -> StatusCode {
    let conn = state.db.lock().unwrap();
    conn.execute(
        "DELETE FROM products WHERE id = ?1 AND user_id = ?2",
        (id, user.id),
    )
    .unwrap();
    StatusCode::NO_CONTENT
}

async fn list_orders(State(state): State<AppState>, user: AuthUser) -> Json<Vec<OrderDto>> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, customer_name, customer_phone, product_name, quantity, freight_value, total_value, status, created_at FROM orders WHERE user_id = ?1 ORDER BY id DESC")
        .unwrap();
    let rows = stmt
        .query_map([user.id], |r| {
            Ok(OrderDto {
                id: r.get(0)?,
                customer_name: r.get(1)?,
                customer_phone: r.get(2)?,
                product_name: r.get(3)?,
                quantity: r.get(4)?,
                freight_value: r.get(5)?,
                total_value: r.get(6)?,
                status: r.get(7)?,
                created_at: r.get(8)?,
            })
        })
        .unwrap();

    Json(rows.filter_map(Result::ok).collect())
}
