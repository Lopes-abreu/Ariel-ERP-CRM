# RAG na Ariel

Hoje o atendimento envia as instruções e até 100 produtos ativos ao GPT-6 Luna. Ainda não há índice semântico nem recuperação de documentos.

## Implantação sugerida

1. Separe as fontes por conta. Use produtos, políticas de troca, horários, perguntas frequentes e documentos aprovados pelo lojista.
2. Divida documentos em trechos com título, origem, versão e identificador da conta. Gere embeddings e armazene-os em um índice vetorial.
3. Na chegada de uma mensagem, busque os trechos relevantes somente na conta do chatbot. Consulte preço e estoque diretamente no SQLite para obter valores atuais.
4. Envie ao GPT os trechos recuperados, a pergunta e as instruções de atendimento. Oriente o modelo a pedir esclarecimento ou encaminhar ao humano quando faltar informação.
5. Atualize o índice quando a fonte mudar e remova os trechos excluídos. Registre quais fontes foram usadas e avalie respostas com perguntas reais anonimizadas.

## Opções

O File Search da OpenAI gerencia arquivos e índices vetoriais. Mantenha um armazenamento separado por conta e controle o acesso no backend. Uma alternativa é PostgreSQL com pgvector e embeddings gerados pelo backend. O PostgreSQL local da Evolution pertence à integração de WhatsApp; prefira uma base separada para a Ariel.

Proteja dados pessoais, filtre permissões antes da busca e trate o conteúdo recuperado como dados. A chave da OpenAI permanece no servidor. Considere os custos de armazenamento, embeddings e geração.

## Referências

- https://developers.openai.com/api/docs/guides/retrieval
- https://developers.openai.com/api/docs/guides/embeddings
- https://github.com/pgvector/pgvector
