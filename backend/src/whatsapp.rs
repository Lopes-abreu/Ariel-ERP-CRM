use crate::{
    auth::AuthUser,
    ai::{self, ChatMessage},
    AppState,
};
use axum::{
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    Json,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{env, time::Duration};

type ApiError = (StatusCode, Json<Value>);
fn error(status: StatusCode, message: &str) -> ApiError {
    (status, Json(json!({ "error": message })))
}

struct Config {
    url: String,
    key: String,
    webhook: String,
    secret: String,
}

fn config() -> Result<Config, ApiError> {
    let read = |name: &str| env::var(name).unwrap_or_default().trim().to_string();
    let url = read("EVOLUTION_API_URL").trim_end_matches('/').to_string();
    let key = read("EVOLUTION_API_KEY");
    let public = read("ARIEL_PUBLIC_URL").trim_end_matches('/').to_string();
    let secret = read("EVOLUTION_WEBHOOK_SECRET");
    let valid_url = reqwest::Url::parse(&url).is_ok_and(|u| {
        matches!(u.scheme(), "http" | "https")
            && u.host_str().is_some()
            && u.username().is_empty()
            && u.password().is_none()
    });
    let valid_public = reqwest::Url::parse(&public).is_ok_and(|u| {
        (u.scheme() == "https" || (u.scheme() == "http" && matches!(u.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"))))
            && u.host_str().is_some()
            && u.username().is_empty()
            && u.password().is_none()
    });
    if !valid_url || !valid_public || key.is_empty() || secret.len() < 32 {
        return Err(error(StatusCode::SERVICE_UNAVAILABLE,
            "Configure EVOLUTION_API_URL, EVOLUTION_API_KEY, ARIEL_PUBLIC_URL e EVOLUTION_WEBHOOK_SECRET no servidor."));
    }
    Ok(Config {
        url,
        key,
        webhook: format!("{public}/api/whatsapp/evolution/webhook"),
        secret,
    })
}

fn client() -> reqwest::Client {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(25))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .expect("HTTP client")
}

async fn evolution(
    cfg: &Config,
    method: reqwest::Method,
    path: &str,
    body: Option<Value>,
) -> Result<Value, ApiError> {
    let mut request = client()
        .request(method, format!("{}{path}", cfg.url))
        .header("apikey", &cfg.key);
    if let Some(body) = body {
        request = request.json(&body);
    }
    let response = request.send().await.map_err(|_| {
        error(
            StatusCode::BAD_GATEWAY,
            "Não foi possível acessar a Evolution API.",
        )
    })?;
    let status = response.status();
    if !status.is_success() {
        return Err(error(StatusCode::BAD_GATEWAY, "A Evolution API recusou a operação. Confira a conexão, a chave e a licença no servidor."));
    }
    Ok(response.json().await.unwrap_or(Value::Null))
}

fn instance(user_id: i64, bot_id: i64) -> String {
    format!("arielbot{user_id}b{bot_id}")
}

fn owned_instance(state: &AppState, user_id: i64, id: i64) -> Result<Option<String>, ApiError> {
    let conn = state.db.lock().unwrap();
    let result = conn.query_row(
        "SELECT whatsapp_instance FROM bots WHERE id = ?1 AND user_id = ?2",
        (id, user_id),
        |r| r.get::<_, Option<String>>(0),
    );
    result.map_err(|_| error(StatusCode::NOT_FOUND, "Bot não encontrado."))
}

#[derive(Deserialize)]
pub struct BotConfig {
    name: String,
    welcome_message: String,
    instructions: String,
    is_active: bool,
}

pub async fn update_bot(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<i64>,
    Json(body): Json<BotConfig>,
) -> Result<StatusCode, ApiError> {
    if body.name.trim().is_empty()
        || body.name.chars().count() > 120
        || body.welcome_message.chars().count() > 2000
        || body.instructions.chars().count() > 8000
    {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "Confira o nome e o tamanho dos textos.",
        ));
    }
    let conn = state.db.lock().unwrap();
    let count = conn.execute(
        "UPDATE bots SET name = ?1, welcome_message = ?2, instructions = ?3, is_active = ?4 WHERE id = ?5 AND user_id = ?6",
        (body.name.trim(), body.welcome_message, body.instructions, i64::from(body.is_active), id, user.id)
    ).map_err(|_| error(StatusCode::INTERNAL_SERVER_ERROR, "Erro ao salvar o bot."))?;
    if count == 0 {
        return Err(error(StatusCode::NOT_FOUND, "Bot não encontrado."));
    }
    Ok(StatusCode::NO_CONTENT)
}

pub async fn status(_user: AuthUser) -> Json<Value> {
    Json(
        json!({ "configured": config().is_ok(), "ai_configured": ai::configured() }),
    )
}

pub async fn connect(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<i64>,
) -> Result<Json<Value>, ApiError> {
    let stored = owned_instance(&state, user.id, id)?;
    let cfg = config()?;
    let name = instance(user.id, id);
    if stored.as_deref().is_some_and(|s| s != name) {
        return Err(error(
            StatusCode::CONFLICT,
            "Este bot possui uma instância antiga. Crie um novo bot para vincular.",
        ));
    }
    let webhook = json!({
        "enabled": true, "url": cfg.webhook, "byEvents": false, "base64": false,
        "headers": { "X-Ariel-Webhook-Secret": cfg.secret }, "events": ["MESSAGES_UPSERT"]
    });
    if stored.is_none() {
        evolution(&cfg, reqwest::Method::POST, "/instance/create", Some(json!({
            "instanceName": name, "integration": "WHATSAPP-BAILEYS", "qrcode": true, "groupsIgnore": true
        }))).await?;
        let conn = state.db.lock().unwrap();
        conn.execute(
            "UPDATE bots SET whatsapp_instance = ?1 WHERE id = ?2 AND user_id = ?3",
            (&name, id, user.id),
        )
        .map_err(|_| {
            error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "Erro ao salvar a instância.",
            )
        })?;
    }
    evolution(
        &cfg,
        reqwest::Method::POST,
        &format!("/webhook/set/{name}"),
        Some(json!({ "webhook": webhook })),
    )
    .await?;
    let data = evolution(
        &cfg,
        reqwest::Method::GET,
        &format!("/instance/connect/{name}"),
        None,
    )
    .await?;
    let qr = data
        .get("base64")
        .or_else(|| data.pointer("/qrcode/base64"))
        .and_then(Value::as_str);
    Ok(Json(json!({ "qrcode": qr })))
}

pub async fn connection(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<i64>,
) -> Result<Json<Value>, ApiError> {
    let stored = owned_instance(&state, user.id, id)?;
    let name = instance(user.id, id);
    if stored.as_deref() != Some(&name) {
        return Ok(Json(json!({ "state": "not_linked" })));
    }
    let cfg = config()?;
    let data = evolution(
        &cfg,
        reqwest::Method::GET,
        &format!("/instance/connectionState/{name}"),
        None,
    )
    .await?;
    Ok(Json(
        json!({ "state": data.pointer("/instance/state").or_else(|| data.get("state")).and_then(Value::as_str).unwrap_or("unknown") }),
    ))
}

fn secret_matches(actual: &str, expected: &str) -> bool {
    if actual.len() != expected.len() {
        return false;
    }
    actual
        .bytes()
        .zip(expected.bytes())
        .fold(0u8, |diff, (a, b)| diff | (a ^ b))
        == 0
}

pub async fn webhook(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(event): Json<Value>,
) -> Result<StatusCode, ApiError> {
    let cfg = config()?;
    let supplied = headers
        .get("x-ariel-webhook-secret")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    if !secret_matches(supplied, &cfg.secret) {
        return Err(error(StatusCode::UNAUTHORIZED, "Webhook não autorizado."));
    }
    if event
        .get("event")
        .and_then(Value::as_str)
        .unwrap_or("")
        .replace(['.', '_'], "")
        .to_lowercase()
        != "messagesupsert"
    {
        return Ok(StatusCode::OK);
    }
    let Some(name) = event.get("instance").and_then(Value::as_str) else {
        return Ok(StatusCode::OK);
    };
    let data = &event["data"];
    let messages = if let Some(array) = data.as_array() {
        array.clone()
    } else {
        vec![data.clone()]
    };
    for message in messages {
        if message
            .pointer("/key/fromMe")
            .and_then(Value::as_bool)
            .unwrap_or(false)
        {
            continue;
        }
        let jid = message
            .pointer("/key/remoteJid")
            .and_then(Value::as_str)
            .unwrap_or("");
        // WhatsApp may identify a contact by LID and provide the phone JID
        // separately. Never treat the opaque LID itself as a phone number.
        let phone_jid = if jid.ends_with("@lid") {
            message.pointer("/key/remoteJidAlt").and_then(Value::as_str).unwrap_or("")
        } else {
            jid
        };
        let Some(number) = phone_jid.strip_suffix("@s.whatsapp.net") else {
            continue;
        };
        if !(10..=15).contains(&number.len()) || !number.bytes().all(|b| b.is_ascii_digit()) {
            continue;
        }
        let id = message
            .pointer("/key/id")
            .and_then(Value::as_str)
            .unwrap_or("");
        let text = message
            .pointer("/message/conversation")
            .or_else(|| message.pointer("/message/extendedTextMessage/text"))
            .and_then(Value::as_str)
            .unwrap_or("")
            .trim();
        if id.is_empty() || text.is_empty() || text.len() > 8000 {
            continue;
        }
        let context = {
            let conn = state.db.lock().unwrap();
            let row = conn.query_row(
                "SELECT id, user_id, name, COALESCE(welcome_message,''), COALESCE(instructions,'') FROM bots WHERE whatsapp_instance = ?1 AND is_active = 1",
                [name], |r| Ok((r.get::<_,i64>(0)?, r.get::<_,i64>(1)?, r.get::<_,String>(2)?, r.get::<_,String>(3)?, r.get::<_,String>(4)?))
            );
            let Ok((bot_id, owner, bot_name, welcome, instructions)) = row else {
                continue;
            };
            if instance(owner, bot_id) != name {
                continue;
            }
            let inserted = conn
                .execute(
                    "INSERT OR IGNORE INTO whatsapp_messages (bot_id, message_id) VALUES (?1, ?2)",
                    (bot_id, id),
                )
                .map_err(|_| {
                    error(
                        StatusCode::INTERNAL_SERVER_ERROR,
                        "Erro ao registrar mensagem.",
                    )
                })?;
            if inserted == 0 {
                continue;
            }
            let mut stmt = conn.prepare("SELECT name, price, stock FROM products WHERE user_id = ?1 AND is_active = 1 LIMIT 100")
                .map_err(|_| error(StatusCode::INTERNAL_SERVER_ERROR, "Erro ao consultar catálogo."))?;
            let products = stmt
                .query_map([owner], |r| {
                    Ok(format!(
                        "{}: R$ {:.2}, estoque {}",
                        r.get::<_, String>(0)?,
                        r.get::<_, f64>(1)?,
                        r.get::<_, i64>(2)?
                    ))
                })
                .map_err(|_| {
                    error(
                        StatusCode::INTERNAL_SERVER_ERROR,
                        "Erro ao consultar catálogo.",
                    )
                })?
                .filter_map(Result::ok)
                .collect::<Vec<_>>()
                .join("\n");
            (bot_id, bot_name, welcome, instructions, products)
        };
        let prompt = format!("Você é {}. Atenda clientes em português. Não invente preços ou estoque. Use o catálogo abaixo.\nBoas-vindas: {}\nInstruções da loja: {}\nCatálogo:\n{}",
            context.1, context.2, context.3, context.4);
        let reply = ai::chat(
            vec![
                ChatMessage {
                    role: "system".into(),
                    content: prompt,
                },
                ChatMessage {
                    role: "user".into(),
                    content: text.into(),
                },
            ],
        )
        .await;
        let reply = match reply {
            Ok(reply) if !reply.trim().is_empty() => reply,
            _ => {
                let conn = state.db.lock().unwrap();
                let _ = conn.execute(
                    "DELETE FROM whatsapp_messages WHERE bot_id = ?1 AND message_id = ?2",
                    (context.0, id),
                );
                return Err(error(
                    StatusCode::BAD_GATEWAY,
                    "Não foi possível gerar a resposta.",
                ));
            }
        };
        let sent = evolution(
            &cfg,
            reqwest::Method::POST,
            &format!("/message/sendText/{name}"),
            Some(json!({ "number": number, "text": reply })),
        )
        .await;
        if let Err(err) = sent {
            let conn = state.db.lock().unwrap();
            let _ = conn.execute(
                "DELETE FROM whatsapp_messages WHERE bot_id = ?1 AND message_id = ?2",
                (context.0, id),
            );
            return Err(err);
        }
        let conn = state.db.lock().unwrap();
        let _ = conn.execute(
            "INSERT OR IGNORE INTO whatsapp_replies(bot_id,message_id,phone) VALUES (?1,?2,?3)",
            (context.0, id, number),
        );
    }
    Ok(StatusCode::OK)
}
