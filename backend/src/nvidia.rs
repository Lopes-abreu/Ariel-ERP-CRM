use reqwest::Client;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Serialize)]
struct NvidiaRequest {
    model: String,
    messages: Vec<ChatMessage>,
    temperature: f32,
    max_tokens: u32,
}

#[derive(Debug, Deserialize)]
struct NvidiaChoice {
    message: ChatMessage,
}

#[derive(Debug, Deserialize)]
struct NvidiaResponse {
    choices: Vec<NvidiaChoice>,
}

pub async fn chat_with_nvidia(
    api_key: &str,
    model: &str,
    messages: Vec<ChatMessage>,
) -> Result<String, String> {
    if api_key.trim().is_empty() {
        return Err("Chave NVIDIA_API_KEY não configurada no servidor.".to_string());
    }

    let client = Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|_| "Erro ao preparar a conexão com a IA.".to_string())?;
    let payload = NvidiaRequest {
        model: model.to_string(),
        messages,
        temperature: 0.7,
        max_tokens: 1024,
    };

    let res = client
        .post("https://integrate.api.nvidia.com/v1/chat/completions")
        .bearer_auth(api_key.trim())
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Erro ao conectar na API NVIDIA: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("API NVIDIA retornou {}: {}", status, body));
    }

    let data: NvidiaResponse = res
        .json()
        .await
        .map_err(|e| format!("Erro ao ler resposta da NVIDIA: {}", e))?;

    data.choices
        .into_iter()
        .next()
        .map(|c| c.message.content)
        .ok_or_else(|| "Resposta vazia da API NVIDIA.".to_string())
}
