# WhatsApp pela Evolution API

No painel Ariel, abra **Bots**, cadastre um chatbot, salve as instruções e selecione **Vincular WhatsApp**. Leia o QR Code em WhatsApp → Dispositivos conectados. A tela consulta o estado da conexão a cada cinco segundos.

## Configuração do servidor

Instale e ative uma instância da Evolution API v2 com o provedor WhatsApp Web (Baileys). A versão 2.4 exige ativação de licença. Consulte as [notas oficiais](https://github.com/evolution-foundation/evolution-api/blob/main/CHANGELOG.md) e a [documentação](https://docs.evolutionfoundation.com.br/).

Configure estas variáveis no ambiente privado do backend Rust, por exemplo em `backend/.env`:

| Variável | Conteúdo |
| --- | --- |
| `EVOLUTION_API_URL` | Endereço da sua Evolution API, acessível pelo backend |
| `EVOLUTION_API_KEY` | Chave de autenticação da Evolution |
| `ARIEL_PUBLIC_URL` | URL HTTPS pública da Ariel, encaminhada ao backend |
| `EVOLUTION_WEBHOOK_SECRET` | Segredo aleatório de pelo menos 32 caracteres |
| `NVIDIA_API_KEY` | Chave da NVIDIA para gerar respostas |
| `NVIDIA_MODEL` | Modelo NVIDIA, opcional |

Reinicie o backend após configurar. O endereço público precisa encaminhar `/api/whatsapp/evolution/webhook` ao backend e preservar o cabeçalho `X-Ariel-Webhook-Secret`. Um endereço local como `127.0.0.1` não recebe eventos de um servidor remoto.

A Ariel cria uma instância por chatbot e configura o webhook. Mensagens de texto individuais recebidas são enviadas à NVIDIA com as instruções e até 100 produtos ativos do usuário. As respostas são enviadas pela Evolution. Mensagens de grupos, mídias e identificadores de contato sem número são ignorados. A integração não mantém histórico da conversa no contexto da IA.

Use uma conta de WhatsApp destinada a testes. A conexão via WhatsApp Web é não oficial e pode resultar em bloqueio da conta. Proteja as chaves e sessões da Evolution. A exclusão do chatbot no painel não remove a instância na Evolution, que deve ser removida pelo administrador.
