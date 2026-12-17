# Chatbot de atendimento para loja

Projeto de atendimento pelo WhatsApp com menu inicial, consulta ao cardápio, registro de pedidos para confirmação e transferência para uma pessoa atendente.

## Fluxo proposto

1. Cumprimentar a pessoa e perguntar seu nome.
2. Exibir um menu numerado com cardápio, agendamento de pedido, chave Pix e atendimento humano.
3. Para agendar, coletar produto, quantidade e data e horário desejados. Registrar o pedido como pendente para o atendente confirmar disponibilidade e pagamento.
4. Ao pedir atendimento humano, pausar as respostas automáticas para aquela conversa.

## Stack recomendada

TypeScript com Node.js para a lógica do bot. Para um protótipo com integração não oficial, a Evolution API com o conector Baileys oferece uma interface REST e webhooks. Nesse conector, prefira opções numeradas em texto, pois listas e botões interativos não têm suporte confiável. [Projeto Evolution API](https://github.com/evolution-foundation/evolution-api) · [Limitação de listas no Baileys](https://strategicprojects.github.io/evolution/reference/send_list.html)

Para atender clientes reais, avalie a WhatsApp Business Platform (Cloud API), que oferece listas e fluxos interativos e reduz a dependência de automação baseada no WhatsApp Web. [Mensagens interativas da Meta](https://developers.facebook.com/docs/whatsapp/guides/interactive-messages) · [Política para empresas](https://whatsappbusiness.com/policy/)

## Estado do projeto

Este repositório contém apenas a documentação inicial e regras para arquivos ignorados pelo Git. A integração com WhatsApp, o painel e os fluxos do bot ainda não foram implementados.

Não armazene tokens, chaves Pix privadas ou credenciais de sessão do WhatsApp no repositório.
