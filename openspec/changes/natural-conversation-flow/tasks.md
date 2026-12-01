## 1. Tutor conversacional

- [x] 1.1 Ajustar as instruções do Luna para alternar reações, comentários e perguntas apoiados no histórico e praticar o tema ao longo da sessão; verificar que o turno continua usando uma única chamada ao provedor.
- [x] 1.2 Tornar a pergunta opcional no contrato e no parser dos turnos em escopo, mantendo pergunta obrigatória na abertura e no redirecionamento fixo; verificar validação por revisão do fluxo e `npm run build`.
- [x] 1.3 Garantir uma ponte contextual em turnos sem pergunta, uma retomada fácil após respostas curtas e tratamento cordial de despedidas explícitas; verificar prompt, classificação de escopo e validação com `npm run build`.

## 2. Apresentação e compatibilidade

- [x] 2.1 Ocultar a pergunta quando `nextQuestion` estiver vazia, preservando feedback, correção, mensagens antigas e campo de resposta; verificar a interface e `npm run build`.
- [x] 2.2 Atualizar a documentação de produto e instruções do projeto sobre turnos sem pergunta e prática gramatical distribuída; verificar consistência com a implementação.
- [x] 2.3 Atualizar a documentação para explicar que respostas sem pergunta ainda oferecem um convite contextual, e que despedidas explícitas não recebem insistência; verificar alinhamento com o comportamento implementado.

## 3. Validação da mudança

- [x] 3.1 Validar a mudança com `openspec validate natural-conversation-flow --strict` e `npm run build`; revisar que não há alteração de schema do banco nem chamada adicional ao provedor.
