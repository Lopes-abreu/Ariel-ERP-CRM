use crate::{auth::AuthUser, AppState};
use axum::{extract::State, http::StatusCode, Json};
use chrono::{Datelike, Local, NaiveDate};
use rusqlite::params;
use serde::Deserialize;
use serde_json::{json, Value};

type ApiError = (StatusCode, Json<Value>);
fn fail(status: StatusCode, message: &str) -> ApiError {
    (status, Json(json!({ "error": message })))
}
fn database_error(_: rusqlite::Error) -> ApiError {
    fail(StatusCode::INTERNAL_SERVER_ERROR, "Erro ao acessar o estoque.")
}

#[derive(Deserialize)]
pub struct MovementReq {
    product_id: i64,
    kind: String,
    quantity: i64,
    unit_value: f64,
    #[serde(default)]
    note: String,
}

pub async fn create(
    State(state): State<AppState>, user: AuthUser, Json(body): Json<MovementReq>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let direction: i64 = match body.kind.as_str() {
        "purchase" | "gift_in" | "donation" | "return" => 1,
        "sale" | "gift_out" | "damage" => -1,
        _ => return Err(fail(StatusCode::BAD_REQUEST, "Tipo de movimentação inválido.")),
    };
    if !(1..=1_000_000).contains(&body.quantity) || !body.unit_value.is_finite()
        || !(0.0..=1_000_000_000.0).contains(&body.unit_value) || body.note.len() > 2000 {
        return Err(fail(StatusCode::BAD_REQUEST, "Confira a quantidade, o valor e a observação."));
    }
    let mut conn = state.db.lock().unwrap();
    let tx = conn.transaction().map_err(database_error)?;
    let product = tx.query_row(
        "SELECT name, stock, is_active FROM products WHERE id=?1 AND user_id=?2",
        (body.product_id, user.id),
        |r| Ok((r.get::<_,String>(0)?, r.get::<_,i64>(1)?, r.get::<_,Option<i64>>(2)?)),
    );
    let (name, stock, active) = match product {
        Ok(p) => p,
        Err(rusqlite::Error::QueryReturnedNoRows) => return Err(fail(StatusCode::NOT_FOUND, "Produto não encontrado.")),
        Err(e) => return Err(database_error(e)),
    };
    if body.kind == "sale" && active == Some(0) {
        return Err(fail(StatusCode::BAD_REQUEST, "Ative o produto antes de vender."));
    }
    let next = stock + direction * body.quantity;
    if next < 0 || next > 1_000_000_000 {
        return Err(fail(StatusCode::BAD_REQUEST, "Estoque insuficiente ou quantidade acima do limite."));
    }
    let cents = (body.unit_value * 100.0).round() as i64;
    tx.execute("UPDATE products SET stock=?1 WHERE id=?2 AND user_id=?3", (next, body.product_id, user.id)).map_err(database_error)?;
    tx.execute(
        "INSERT INTO stock_movements(user_id,product_id,product_name,kind,quantity,unit_cents,note) VALUES (?1,?2,?3,?4,?5,?6,?7)",
        params![user.id, body.product_id, name, body.kind, body.quantity, cents, body.note.trim()],
    ).map_err(database_error)?;
    let id = tx.last_insert_rowid();
    tx.commit().map_err(database_error)?;
    Ok((StatusCode::CREATED, Json(json!({ "id": id, "stock": next }))))
}

pub async fn list(State(state): State<AppState>, user: AuthUser) -> Result<Json<Value>, ApiError> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn.prepare("SELECT id,product_name,kind,quantity,unit_cents,note,created_at FROM stock_movements WHERE user_id=?1 ORDER BY id DESC LIMIT 500").map_err(database_error)?;
    let rows = stmt.query_map([user.id], |r| Ok(json!({
        "id": r.get::<_,i64>(0)?, "product_name": r.get::<_,String>(1)?,
        "kind": r.get::<_,String>(2)?, "quantity": r.get::<_,i64>(3)?,
        "unit_value": r.get::<_,i64>(4)? as f64 / 100.0, "note": r.get::<_,String>(5)?,
        "created_at": r.get::<_,String>(6)?
    }))).map_err(database_error)?;
    let data = rows.collect::<Result<Vec<_>,_>>().map_err(database_error)?;
    Ok(Json(json!(data)))
}

pub async fn dashboard(State(state): State<AppState>, user: AuthUser) -> Result<Json<Value>, ApiError> {
    let conn = state.db.lock().unwrap();
    let (stock_units, stock_value): (i64,f64) = conn.query_row(
        "SELECT COALESCE(SUM(stock),0), COALESCE(SUM(stock*price),0) FROM products WHERE user_id=?1",
        [user.id], |r| Ok((r.get(0)?,r.get(1)?)),
    ).map_err(database_error)?;
    let (sales, returns, outgoing, sold_units): (i64,i64,i64,i64) = conn.query_row(
        "SELECT COALESCE(SUM(CASE WHEN kind='sale' THEN quantity*unit_cents ELSE 0 END),0),
         COALESCE(SUM(CASE WHEN kind='return' THEN quantity*unit_cents ELSE 0 END),0),
         COALESCE(SUM(CASE WHEN kind IN ('sale','gift_out','damage') THEN quantity*unit_cents ELSE 0 END),0),
         COALESCE(SUM(CASE WHEN kind='sale' THEN quantity ELSE 0 END),0)
         FROM stock_movements WHERE user_id=?1 AND strftime('%Y-%m',created_at,'localtime')=strftime('%Y-%m','now','localtime')",
        [user.id], |r| Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?)),
    ).map_err(database_error)?;
    let mut stmt = conn.prepare(
        "SELECT w.phone,COUNT(*) AS total FROM whatsapp_replies w JOIN bots b ON b.id=w.bot_id
         WHERE b.user_id=?1 AND strftime('%Y-%m',w.created_at,'localtime')=strftime('%Y-%m','now','localtime')
         GROUP BY w.phone ORDER BY total DESC LIMIT 5"
    ).map_err(database_error)?;
    let rows = stmt.query_map([user.id], |r| {
        let phone: String = r.get(0)?;
        let tail: String = phone.chars().rev().take(4).collect::<String>().chars().rev().collect();
        Ok(json!({ "label": format!("•••• {tail}"), "replies": r.get::<_,i64>(1)? }))
    }).map_err(database_error)?;
    let clients = rows.collect::<Result<Vec<_>,_>>().map_err(database_error)?;
    let now = Local::now();
    let next = if now.month() == 12 { NaiveDate::from_ymd_opt(now.year()+1,1,1) }
        else { NaiveDate::from_ymd_opt(now.year(),now.month()+1,1) }.unwrap();
    let days = next.pred_opt().unwrap().day() as f64;
    let net = (sales - returns) as f64 / 100.0;
    Ok(Json(json!({
        "stock_units": stock_units, "stock_value": stock_value,
        "sales": sales as f64 / 100.0, "returns": returns as f64 / 100.0,
        "net_sales": net, "outgoing": outgoing as f64 / 100.0, "sold_units": sold_units,
        "projection": net / now.day() as f64 * days, "clients": clients
    })))
}
