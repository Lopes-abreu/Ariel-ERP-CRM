# WhatsApp local com Evolution

No Windows, execute `scripts/setup-local.ps1` com Node.js, npm, Git e Rust/Cargo instalados. O script prepara Evolution 2.3.8 e PostgreSQL locais sem Docker, gera segredos e inicia a Ariel. Configure `OPENAI_API_KEY` no `.env` local para respostas de IA. Não publique esse arquivo.

Para iniciar novamente após a preparação, execute `node scripts/start-ariel-local.mjs` na raiz. A interface fica em http://127.0.0.1:5174. A Evolution usa a porta 18080 e o PostgreSQL a 5439, ambos locais.

Em Configurações → Chatbot e WhatsApp, salve as instruções, vincule o WhatsApp e leia o QR Code em Dispositivos conectados. O atendimento automático precisa estar habilitado.

O webhook local funciona porque Evolution e Ariel rodam na mesma máquina. Em produção, configure `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `ARIEL_PUBLIC_URL` com HTTPS e `EVOLUTION_WEBHOOK_SECRET` com pelo menos 32 caracteres no ambiente privado. Restrinja o acesso à Evolution e ao banco.

O modo WhatsApp Web é não oficial e pode sofrer bloqueios ou exigir nova vinculação. Use um número de teste. A integração atende mensagens de texto individuais e envia instruções e até 100 produtos ativos ao modelo. Consulte [RAG](rag.md) para a evolução da busca de conhecimento.
