# Chatbot de atendimento para loja

Sistema completo de chatbot WhatsApp para loja: cadastro de conta, planos via Mercado Pago, vinculação Evolution API, gerenciamento de estoque, catálogo de produtos, cálculo de frete e resposta por IA.

## Fluxo do usuário

1. **Criar conta** — cadastro com nome, email e senha no site.
2. **Escolher um plano** — Plano Inicial (R$ 39,99) ou Plano Top (R$ 69,99), com pagamento pelo Mercado Pago. A liberação é automática após a aprovação do pagamento.
3. **Vincular WhatsApp** — cadastra o número da loja na instância da Evolution API.
4. **Atender clientes** — o chatbot responde pelos clientes pelo WhatsApp, com comportamento diferente conforme o plano.

## Planos

| Recurso | Plano Inicial (R$ 39,99) | Plano Top (R$ 69,99) |
|---------|--------------------------|----------------------|
| Quantidade de bots | 1 bot simples | 1 bot com IA |
| Uso de API de IA | Não | Sim (OpenAI, Anthropic ou Ollama) |
| Cardápio no perfil | Não | Sim |
| Consulta de produtos e valores | Não | Sim |
| Cálculo de frete por CEP | Não | Sim |
| Controle de estoque | Não | Sim |
| Nome personalizado do bot | Não | Sim |

## Stack

- **Backend:** Node.js + Express
- **Banco de dados:** SQLite (arquivo `server/database.sqlite`, gerado automaticamente)
- **Autenticação:** JWT em cookie HTTP-only + senhas com bcrypt
- **Pagamento:** Mercado Pago (checkout + webhook de notificação)
- **WhatsApp:** Evolution API
- **Consulta de CEP:** ViaCEP (gratuita, sem cadastro)
- **Frontend:** EJS + CSS puro (design azul piscina + branco fosco, sem neon nem degradês)

## Rotas da aplicação

| Relação | Caminho | Descrição |
|---------|---------|-----------|
| Pública | `/` | Página inicial |
| Pública | `/login` | Login |
| Pública | `/register` | Cadastro |
| Protegida | `/dashboard` | Painel principal |
| Protegida | `/plans` | Escolha e pagamento de planos |
| Protegida | `/bots` | Vincular e gerenciar bot WhatsApp |
| Protegida | `/products` | Estoque e catálogo de produtos (Plano Top) |
| Protegida | `/orders` | Pedidos recebidos pelo WhatsApp |
| Protegida | `/models` | Escolher modelo de IA (Plano Top) |
| Pagamento | `/payment/success` | Pagamento aprovado |
| Pagamento | `/payment/failure` | Pagamento falhou |
| Pagamento | `/payment/pending` | Pagamento pendente |

## Variáveis de ambiente (`.env`)

Crie um arquivo `.env` na raiz do projeto:

```env
PORT=3000
JWT_SECRET=sua-chave-secreta-aqui
MP_ACCESS_TOKEN=SEU_ACCESS_TOKEN_DO_MERCADO_PAGO
BASE_URL=http://localhost:3000
```

- `MP_ACCESS_TOKEN`: token de acesso do Mercado Pago (necessário para o checkout funcionar).
- `BASE_URL`: URL base do seu servidor (usada nos `back_urls` do Mercado Pago).
- O webhook do Mercado Pago fica em: `POST /api/payments/webhook`

## Rodar localmente

```bash
# Instalar dependências
npm install

# Iniciar o servidor
npm start

# Acessar no navegador
# http://localhost:3000
```

## Banco de dados

O SQLite é criado automaticamente na primeira execução em `server/database.sqlite`. As tabelas são:

- `users` — usuários, plano e status
- `bots` — bots vinculados ao WhatsApp (Evolution API)
- `products` — estoque/catálogo do dono da loja
- `orders` — pedidos recebidos pelo chatbot
- `payments` — pagamentos de planos via Mercado Pago
- `model_providers` — provedores de IA disponíveis

## Webhooks

- **Mercado Pago:** `POST /api/payments/webhook` — recebe notificações de pagamento e libera o plano automaticamente quando aprovado.
- **Evolution API:** configure o webhook da sua instância para apontar para o seu servidor e encaminhar mensagens do WhatsApp para o bot.

## Não armazene no repositório

Tokens, chaves Pix privadas, credenciais de sessão do WhatsApp, `MP_ACCESS_TOKEN` e `JWT_SECRET`.
