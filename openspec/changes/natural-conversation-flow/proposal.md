## Why

O tutor já recebe o histórico e o objetivo gramatical, mas a conversa soa como uma sequência de exercícios quando toda resposta precisa terminar com uma pergunta. Permitir reações e comentários naturais entre perguntas deve deixar a prática mais fluida sem perder o foco de aprendizagem.

## What Changes

- Permitir que o tutor responda com uma reação ou comentário breve sem fazer uma pergunta em alguns turnos.
- Garantir que turnos sem pergunta, enquanto a prática continua, ainda deixem uma ponte contextual e simples para a pessoa seguir falando.
- Ajudar a pessoa a retomar o assunto depois de respostas curtas, sem transformar a retomada em exercício gramatical; respeitar quando ela disser claramente que quer encerrar.
- Tornar opcional a pergunta de continuidade; quando existir, ela deve ser única, natural e apoiada no contexto da conversa.
- Tratar o conceito gramatical como objetivo ao longo da sessão, sem pedir que a pessoa o repita em toda resposta, especialmente após um uso correto.
- Manter correções concisas, oportunidades de autocorreção quando necessário, filtro de escopo, tradução e histórico atuais.
- Preservar uma chamada ao provedor por turno de tutoria.

## Capabilities

### New Capabilities
- `conversational-flow`: controla como o tutor alterna entre reações, perguntas naturais e oportunidades de prática gramatical.

### Modified Capabilities

## Impact

- `server/provider.ts`: prompt, schema e validação de respostas do tutor.
- `src/domain/tutor.ts` e `src/PracticeApp.tsx`: representação e apresentação de turnos sem pergunta.
- `server/conversationRoutes.ts`: persistência do turno sem exigir pergunta.
- Nova especificação OpenSpec para o fluxo conversacional. Não se prevê migração de banco nem chamada adicional ao modelo.
