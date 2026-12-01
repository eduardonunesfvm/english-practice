## Purpose

Faz com que a prática por texto pareça uma conversa guiada, permitindo reações naturais entre perguntas sem abandonar o tema, o nível ou o objetivo gramatical escolhidos.

## ADDED Requirements

### Requirement: O tutor não exige uma pergunta em todo turno
O sistema SHALL permitir que um turno do tutor contenha somente uma reação ou comentário breve, sem pergunta de continuidade. Enquanto a conversa estiver em andamento, um turno sem pergunta SHALL incluir uma ponte contextual e simples que mostre como a pessoa pode continuar falando, sem exigir o uso de uma estrutura gramatical. Quando uma pergunta for usada, o turno SHALL conter no máximo uma pergunta em inglês. A interface SHALL apresentar turnos sem pergunta normalmente e SHALL manter a pessoa livre para responder.

#### Scenario: Reação sem pergunta
- **WHEN** uma reação breve for suficiente para reconhecer uma resposta ou manter o fluxo
- **THEN** o tutor responde sem acrescentar uma pergunta apenas para preencher o turno

#### Scenario: Pergunta de continuidade
- **WHEN** uma pergunta ajudar a conversa a avançar
- **THEN** o tutor faz no máximo uma pergunta natural em inglês e deixa a pessoa continuar pelo campo de resposta

#### Scenario: Comentário com ponte para continuar
- **WHEN** uma reação sem pergunta for adequada e a prática continuar aberta
- **THEN** o tutor reconhece o conteúdo e inclui um convite natural ligado ao relato, como contar o que aconteceu depois, sem transformar o turno em exercício gramatical

#### Scenario: Resposta muito curta
- **WHEN** a pessoa responde apenas com uma confirmação breve ou pouco conteúdo
- **THEN** o tutor evita apenas repetir a confirmação e oferece uma pergunta simples ou um convite contextual para retomar o assunto

#### Scenario: Encerramento explícito
- **WHEN** a pessoa diz claramente que precisa parar ou quer encerrar
- **THEN** o tutor responde de forma breve e cordial sem pressionar por outra resposta

### Requirement: O conceito gramatical é praticado ao longo da sessão
O tutor SHALL manter o tema e o nível escolhidos como objetivos da sessão, sem exigir uma demonstração direta do conceito gramatical em toda resposta. Quando a pessoa usar o conceito de forma adequada, o tutor SHALL reconhecer o uso e continuar a conversa sem pedir que a estrutura seja repetida imediatamente. Quando uma oportunidade clara for perdida ou houver um erro relevante, o tutor SHALL oferecer no máximo uma correção ou pista concisa antes de seguir.

#### Scenario: Uso adequado do conceito
- **WHEN** a pessoa usa corretamente o conceito gramatical escolhido
- **THEN** o tutor reconhece o uso e pode priorizar uma reação ou continuidade natural em vez de propor outro exercício da mesma estrutura

#### Scenario: Oportunidade perdida ou erro relevante
- **WHEN** a pessoa tenta responder, mas não usa o conceito esperado ou comete um erro relevante
- **THEN** o tutor oferece uma correção ou pista breve e convida a pessoa a tentar novamente somente quando isso fizer sentido para a conversa

### Requirement: A continuidade se apoia no contexto da conversa
O tutor SHALL usar as mensagens anteriores para continuar a história ou o assunto trazido pela pessoa, variar o tipo de continuidade e evitar repetir um molde de exercício em turnos consecutivos. O tutor SHALL manter a conversa dentro do escopo da prática e não SHALL inventar fatos pessoais ou eventos não fornecidos no histórico.

#### Scenario: Continuidade baseada no relato
- **WHEN** a pessoa compartilha um acontecimento, uma lembrança ou uma opinião durante a prática
- **THEN** o tutor reage a esse conteúdo e escolhe entre comentar, fazer uma pergunta natural ou oferecer uma pista gramatical conforme o histórico recente

#### Scenario: Sem pergunta nova necessária
- **WHEN** a pessoa já usou a estrutura corretamente e uma nova pergunta direta tornaria o turno parecido com outro exercício
- **THEN** o tutor pode responder com uma reação contextual sem repetir a estrutura-alvo como prompt
