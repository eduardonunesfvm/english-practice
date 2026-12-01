## Context

Ver `proposal.md` para a motivação e `specs/conversational-flow/spec.md` para o contrato observável. Hoje `server/provider.ts` exige `nextQuestion` e valida exatamente um ponto de interrogação em cada resposta em escopo. A interface guarda o turno como JSON estruturado e pode apresentar `feedback`, correção e pergunta separadamente.

## Goals / Non-Goals

**Goals:**
- Tornar a pergunta de continuidade opcional nos turnos comuns, sem alterar o formato de mensagens já armazenadas.
- Continuar exigindo uma pergunta no primeiro turno da prática e no redirecionamento fixo de escopo.
- Ocultar o bloco de pergunta na interface quando o valor estiver vazio.
- Orientar o tutor a reagir ao conteúdo e alternar comentários, perguntas e pistas gramaticais com base no histórico recente.
- Dar um caminho claro para continuar quando a pergunta for omitida, com uma ponte contextual; reconhecer despedidas explícitas sem insistir.

**Non-Goals:**
- Alterar níveis, catálogo, correções, sínteses, traduções, limite de uso ou filtro de escopo.
- Adicionar controles de estilo de tutor ou novas chamadas ao modelo.
- Introduzir migração de banco, porque `nextQuestion` já é armazenado dentro do JSON da mensagem.

## Decisions

### Manter `nextQuestion` como string e usar string vazia para indicar ausência

O schema estruturado do provedor continuará contendo a propriedade obrigatória `nextQuestion`, mas as instruções permitirão `""` quando uma pergunta não for natural naquele turno. O parser aceitará esse caso somente em respostas comuns em escopo; uma pergunta não vazia continuará validada para conter exatamente uma pergunta em inglês. Isso preserva compatibilidade com mensagens já salvas e evita uma migração para `null` ou um novo tipo de turno.

Alternativa considerada: tornar o campo anulável e adicionar tipo explícito de movimento conversacional. Essa forma descreve melhor o estado, mas exigiria mudar mais contratos sem benefício para a interface atual.

### Manter convites nos turnos de abertura e redirecionamento

O primeiro turno da prática continuará convidando a pessoa a falar. O redirecionamento fixo depois de uma mensagem fora de escopo também conservará sua pergunta para retomar a atividade. A pergunta opcional aplica-se aos turnos normais depois que a conversa começou.

### Fazer handoff mesmo sem pergunta

Quando `nextQuestion` estiver vazio e a pessoa não tiver sinalizado que quer encerrar, o campo `feedback` deve terminar com um convite curto e específico para continuar o assunto, por exemplo contar o que aconteceu depois ou acrescentar um detalhe da lembrança. Esse convite não deve exigir o conceito gramatical. Uma resposta muito curta não deve receber apenas um eco: o tutor deve oferecer uma pergunta fácil ou uma ponte contextual. Uma despedida clara é tratada como parte da conversa e recebe uma resposta cordial sem novo convite.

Alternativa considerada: deixar a pessoa descobrir sozinha que pode continuar pelo composer, ou adicionar botões de respostas sugeridas. O convite textual resolve o fluxo sem nova interface nem chamada ao provedor.

### Distribuir o objetivo gramatical em vez de repeti-lo por turno

As instruções do tutor distinguirão um uso correto do conceito de uma oportunidade perdida. Depois de um uso correto, o tutor pode responder ao conteúdo e deixar a estrutura repousar. Se houver erro relevante ou a estrutura não aparecer em uma oportunidade clara, pode oferecer uma correção ou uma pista curta. Não haverá cadência fixa por número de turnos; o histórico torna a decisão mais natural para conversas diferentes.

Alternativa considerada: solicitar uma classificação em uma chamada adicional ou introduzir um contador persistido de domínio gramatical. Isso aumentaria latência/custo ou escopo de dados sem ser necessário para a primeira melhoria.

### Preservar o formato visual existente

A interface mantém o turno de tutor, a correção e a pergunta em suas posições atuais. Quando `nextQuestion` estiver vazia, renderiza o feedback e a correção disponíveis sem um elemento vazio de pergunta. O campo de resposta permanece ativo, permitindo que a pessoa continue naturalmente.

## Risks / Trade-offs

- [O modelo pode omitir perguntas demais e deixar a pessoa sem uma próxima deixa] → Manter o turno de abertura com pergunta, orientar comentários a reconhecer ou desenvolver o relato e revisar os primeiros fluxos visuais.
- [O modelo pode ainda preferir o padrão de pergunta por causa do contexto] → Remover a exigência literal de uma pergunta por turno, explicar quando não perguntar e validar saída vazia no parser.
- [Convites frequentes podem parecer novos exercícios ou insistência] → Ancorá-los em detalhes que a pessoa contou, não exigir gramática e reconhecer despedidas explícitas; uma confirmação curta ambígua recebe só uma retomada leve.
- [Versões antigas podem receber mensagens com pergunta vazia durante uma reversão] → O campo continua sendo string e a resposta pode ser exibida sem pergunta; não há mudança de banco nem de API pública.

## Migration Plan

Não há migração de banco. Publicar o backend e o frontend juntos. Em caso de rollback, reverter o deployment para o commit anterior; as mensagens existentes permanecem válidas porque o campo continua string.
