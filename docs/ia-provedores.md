# IA da Ariel

Todos os chatbots usam OpenAI com GPT-6 Luna e esforço de raciocínio `low`.
A seleção está definida em `backend/src/ai.rs` e usa a API Responses.
O serviço usa a modalidade padrão da API.

Configure `OPENAI_API_KEY` no ambiente do backend ou no arquivo `.env` local ignorado pelo Git.
Reinicie o backend após trocar a chave. Em produção, use o gerenciador de segredos da hospedagem.
O usuário precisa ter acesso ao modelo e cota disponível na API.

A conexão WhatsApp continua dependendo da configuração da Evolution API.
