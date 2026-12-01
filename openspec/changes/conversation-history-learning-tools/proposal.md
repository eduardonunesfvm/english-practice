## Why

Hoje a prática e seu histórico existem somente na aba atual. Uma lista de chats permitiria retomar conversas, rever correções e reconhecer cada prática; traduções contextuais ajudariam quem está aprendendo, enquanto um limite de escopo evita que o tutor vire um chat de uso geral pago pelo projeto.

## What Changes

- Persistir conversas e mensagens por conta e apresentar uma lista de chats com retomada, novo chat, título editável e exclusão.
- Guardar tema, nível, mensagens, correções e síntese; atualizar o chat após cada turno aceito e restaurar seu contexto ao reabri-lo.
- Manter o tutor no ensino de inglês e no tema escolhido. Identificar mensagens fora de escopo na mesma chamada ao Luna, responder com um redirecionamento curto e pausar o chat após duas tentativas consecutivas fora de escopo.
- Traduzir sob demanda uma mensagem inteira ou uma palavra/trecho selecionado de uma mensagem do chat, mantendo a tradução junto ao trecho e sem transformá-la em novo turno da conversa.
- Aplicar limites de tamanho e chamadas de tutoria também às traduções e documentar o armazenamento persistente das mensagens e controles de exclusão.

## Capabilities

### New Capabilities
- `chat-history`: conversas persistentes vinculadas à conta, com listagem, retomada, renomeação e exclusão.
- `tutor-scope-guard`: restrição de respostas ao aprendizado de inglês e pausa de chats após tentativas repetidas fora de escopo.
- `contextual-translation`: tradução contextual, solicitada pela pessoa, de conteúdo já presente no chat.

### Modified Capabilities

Nenhuma. O repositório ainda não possui especificações principais para essas capacidades.

## Impact

Afeta `src/App.tsx`, os tipos e clientes de tutoria, `server/index.ts`, `server/provider.ts`, `server/database.ts`, novas migrações PostgreSQL, limites Redis e README/AGENTS.md. Não requer dependências de runtime. As mensagens passarão a ser armazenadas no PostgreSQL sob a conta proprietária e não devem aparecer em logs. O provedor continuará recebendo apenas o contexto necessário para responder ao turno, com limites para evitar reenviar indefinidamente o transcript inteiro.