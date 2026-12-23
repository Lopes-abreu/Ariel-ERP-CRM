use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::env;

// Ariel uses one centrally managed model for every chatbot.
pub const PROVIDER: &str = "openai";
pub const MODEL: &str = "gpt-6-luna";
pub const REASONING_EFFORT: &str = "low";

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

pub async fn chat(messages: Vec<ChatMessage>) -> Result<String, String> {
    let key = env::var("OPENAI_API_KEY").unwrap_or_default();
    if key.trim().is_empty() {
        return Err("A chave OpenAI não está configurada no servidor.".into());
    }
    let client = Client::builder().timeout(std::time::Duration::from_secs(90))
        .redirect(reqwest::redirect::Policy::none()).build()
        .map_err(|_| "Erro ao preparar a conexão com a OpenAI.")?;
    let response = client.post("https://api.openai.com/v1/responses")
        .bearer_auth(key.trim())
        .json(&json!({
            "model": MODEL,
            "reasoning": { "effort": REASONING_EFFORT },
            "input": messages,
            "max_output_tokens": 2048
        }))
        .send().await.map_err(|_| "Falha ao conectar com a OpenAI.")?;
    if !response.status().is_success() {
        return Err(format!("OpenAI retornou HTTP {}. Confira a chave, o acesso ao modelo e a cota.", response.status()));
    }
    let data: Value = response.json().await.map_err(|_| "Resposta inválida da OpenAI.")?;
    let reply = data["output"].as_array().into_iter().flatten()
        .filter(|item| item["type"] == "message")
        .filter_map(|item| item["content"].as_array())
        .flatten()
        .filter(|part| part["type"] == "output_text")
        .filter_map(|part| part["text"].as_str())
        .collect::<Vec<_>>().join("\n");
    if reply.trim().is_empty() {
        return Err("A OpenAI não retornou texto. Confira o limite de saída e a disponibilidade do modelo.".into());
    }
    Ok(reply)
}

pub fn configured() -> bool {
    env::var("OPENAI_API_KEY").is_ok_and(|key| !key.trim().is_empty())
}
