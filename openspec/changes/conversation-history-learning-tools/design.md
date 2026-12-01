## Context

Veja `proposal.md` e as três especificações para motivação e comportamento esperado. Hoje `TutorClient` guarda o transcript apenas em memória, envia `history` completa ao servidor e recebe turnos estruturados. `server/index.ts` valida tema, nível, mensagens de até 2.000 caracteres e até 31 entradas; o provedor usa `gpt-6-luna` com `store: false` e limite de saída. PostgreSQL mantém contas; Redis mantém sessões e rate limits. O produto documenta que mensagens não são persistidas. A direção visual atual, incluindo o painel de configuração e a conversa, está em `DESIGN.md`.

## Goals / Non-Goals

**Goals:**

- Tornar o PostgreSQL a fonte de verdade de conversas, sequência de mensagens, estado de escopo e traduções.
- Preservar o limite atual de tamanho e contexto por prática para manter custo e superfície de abuso delimitados.
- Integrar histórico e tradução à tela atual, mantendo uso por teclado e celular e explicitando a persistência.
- Aplicar autorização, validação e limites no servidor; o cliente não decide propriedade, escopo ou conteúdo a enviar ao modelo.

**Non-Goals:**

- Chat geral, tradução de texto colado que não esteja na conversa, busca textual, compartilhamento, exportação ou analytics de conversas.
- Limite global exato de gastos do provedor; rate limits por conta/IP reduzem abuso, mas não substituem controles de faturamento do provedor.
- Alterar cadastro/login, adicionar confirmação de e-mail, implementar voz ou persistir conteúdo fora do fluxo de tutoria.
- Aumentar o teto de 31 mensagens por prática ou o limite de 2.000 caracteres por mensagem nesta mudança.

## Decisions

1. **PostgreSQL como armazenamento canônico.** Criar, em migração aditiva, `conversations` ligada a `users` e `conversation_messages` ordenada por sequência, com metadados estruturados do turno do tutor e marcação de escopo. Guardar título, tema, nível, síntese, estado ativo/pausado, contador consecutivo de desvios e datas de atividade. Guardar traduções em registros ligados à mensagem/trecho de origem. Índices cobrem proprietário + atividade e conversa + ordem. Chaves estrangeiras em cascata removem mensagens e traduções ao excluir a conversa. Não há conversas anteriores no banco para backfill; sessões locais atuais deixam de existir ao recarregar após a implantação.

2. **Servidor como fonte de verdade do transcript.** Criar endpoints autenticados para criar, listar, abrir, renomear, excluir, continuar e resumir conversas. Turnos e traduções recebem IDs da conversa/mensagem, nunca um transcript arbitrário como fonte de autoridade. Cada query de leitura ou escrita limita pelo usuário da sessão; uma conversa inexistente ou alheia retorna resposta genérica sem expor conteúdo. Persistir o input e a resposta estruturada juntos somente após um turno válido do provedor. Não manter uma transação PostgreSQL aberta durante a chamada externa. Usar sequência/identificador de solicitação para rejeitar duplicatas e respostas fora de ordem.

3. **Título automático sem chamada adicional.** Solicitar um título curto como campo estruturado na mesma chamada do primeiro turno da pessoa; o servidor valida o comprimento e salva apenas uma vez. A pessoa pode renomear com 1–60 caracteres. Consideramos o modelo de título pelo tema + primeira participação, em vez de nome fixo por data ou chamada separada, para que a lista ajude a reconhecer os chats sem custo de uma nova requisição.

4. **Escopo classificado dentro do turno do Luna.** Estender a saída estruturada do tutor para incluir `in_scope` ou `out_of_scope`; não executar uma segunda chamada de classificador. O prompt do servidor define prática de inglês e dúvidas sobre frases do chat como escopo, inclusive esclarecimentos em pt-BR. Para desvio, o servidor ignora o conteúdo de resposta livre do modelo e envia uma mensagem curta e fixa de redirecionamento. Manter o contador consecutivo na linha da conversa; um turno relevante reinicia-o. O segundo desvio consecutivo pausa a conversa e as requisições posteriores não chamam o provedor. O cliente deixa claro que uma nova prática inicia outro chat.

5. **Tradução vinculada a uma mensagem elegível.** Um endpoint recebe `conversationId`, `messageId`, o trecho selecionado e sua posição/campo de origem. O servidor carrega a mensagem própria, confirma que o trecho é parte exata de um segmento em inglês relacionado à prática e limita a seleção a 500 caracteres. O pedido ao provedor contém apenas esse texto delimitado como dado, instrução de tradução para pt-BR e contexto mínimo permitido; usa `store: false` e saída curta. O endpoint pode reutilizar tradução idêntica já armazenada para não pagar outra chamada. A tradução fica junto ao segmento, não entra na sequência de turnos nem no contexto do próximo pedido ao tutor.

6. **Aplicar os limites Redis existentes a todo uso de IA.** Chamadas para turno, síntese e tradução compartilham o limite atual por IP e conta. Uma tradução sob demanda conta como uma chamada. Permanecem também os limites de corpo e contexto por prática. Criar novos chats não zera rate limits. Não afirmar que o filtro elimina o custo do primeiro ou do segundo desvio: cada classificação ocorre dentro de uma chamada necessária; o bloqueio evita chamadas subsequentes naquele chat.

7. **Interface de histórico no painel existente.** Manter a conversa e seus controles visuais da identidade atual. No desktop, usar o painel lateral para “Nova conversa” e lista ordenada por atividade; cada item apresenta título, tema e nível com ações acessíveis para renomear e excluir. Reabrir restaura a conversa; “Nova conversa” retorna à escolha atual de tema/nível. Em viewport móvel, apresentar a lista em painel sobreposto com foco e fechamento por teclado. Mostrar aviso breve de que chats ficam salvos na conta até serem apagados. A tradução aparece sob demanda junto à mensagem: ação de tradução completa por mensagem e ação para seleção de palavra/trecho, com estados de carregamento, erro e resultado persistido.

8. **Privacidade e documentação.** Atualizar README e AGENTS para substituir a afirmação de que o projeto não salva conversas. Explicar que transcripts, correções, sínteses e traduções ficam em PostgreSQL até exclusão, são vinculados à conta e podem ser enviados à OpenAI para a chamada solicitada; `store: false` continua sendo usado. Nenhum corpo, seleção ou resposta deve ser registrado em logs. A exclusão remove os dados ativos em cascata; política de retenção de backups da hospedagem não deve ser descrita como exclusão instantânea se ela não estiver sob controle da aplicação.

## Risks / Trade-offs

- Classificação de escopo pode errar uma mensagem válida → um desvio gera apenas redirecionamento e um turno válido reinicia a contagem; a pausa requer dois desvios consecutivos.
- A pessoa pode abrir novos chats para repetir desvios → limite Redis existente continua valendo entre chats; isso não constitui teto global de gastos.
- Persistência amplia o impacto de acesso indevido ou exposição de dados → toda operação valida proprietário no servidor, logs omitem conteúdo, exclusão apaga registros associados e a interface informa a retenção.
- Resposta externa pode falhar depois de a pessoa enviar texto → manter o rascunho no cliente, não gravar metade de um turno e permitir nova tentativa sem duplicar gravações concluídas.
- Atualizações concorrentes ou retries podem duplicar mensagens → aplicar identificador único da solicitação e versão/ordem da conversa na gravação.
- A lista de históricos precisa coexistir com o painel de configuração atual → reutilizar o painel auxiliar e oferecer configuração ao iniciar chat; drawer móvel segue a ordem de foco existente.
- Há uma mudança futura adiada de confirmação de e-mail que também exigirá migração PostgreSQL → ao aplicar esta proposta, atribuir versões de migração sequenciais com base no schema realmente implantado e reconciliar qualquer migração intermediária; não presumir que somente `001_users` continuará presente.

## Migration Plan

1. Confirmar as migrações já aplicadas no ambiente de destino e criar migração aditiva, transacional, com chaves estrangeiras, índices e cascatas; não alterar ou remover dados de contas existentes.
2. Publicar API e frontend juntos. A inicialização aplica a migração antes de expor rotas. A partir da implantação, somente novos chats terão histórico persistente; não existe transcript prévio para importar.
3. Verificar criação/listagem, reabertura, renomeação/exclusão, autorização entre contas, bloqueio após desvios, tradução elegível, rejeição de texto externo e limites compartilhados.
4. Em rollback, manter tabelas e dados. A versão antiga pode voltar a servir seu fluxo temporário, mas não apaga conversas persistidas; restaurar a versão nova reativa o histórico.

## Open Questions

Nenhuma bloqueante para implementar. Valores iniciais assumidos nesta proposta: pausa após dois desvios consecutivos; seleção de tradução de até 500 caracteres; tradução para pt-BR; retenção até exclusão feita pela pessoa; máximo atual de 31 mensagens e 2.000 caracteres por mensagem.