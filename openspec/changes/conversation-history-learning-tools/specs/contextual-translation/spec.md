## Purpose

Ajuda a pessoa a compreender mensagens de inglês e vocabulário dentro da própria prática, oferecendo tradução contextual sob demanda sem transformar o tutor em um serviço geral de tradução.

## ADDED Requirements

### Requirement: Tradução contextual sob demanda
O sistema SHALL permitir solicitar a tradução para pt-BR de uma mensagem inteira ou de uma seleção de até 500 caracteres presente em uma mensagem elegível da conversa. A tradução SHALL considerar o contexto da conversa e preservar o sentido, evitando equivalências palavra por palavra quando elas não forem naturais.

#### Scenario: Traduzir mensagem inteira
- **WHEN** a pessoa solicita traduzir uma mensagem elegível do tutor ou uma resposta própria relacionada à prática
- **THEN** o sistema apresenta a tradução em pt-BR junto à mensagem original

#### Scenario: Traduzir palavra ou trecho
- **WHEN** a pessoa seleciona uma palavra ou trecho contínuo de até 500 caracteres de uma mensagem elegível e solicita tradução
- **THEN** o sistema mostra o significado contextual do trecho junto à mensagem original

#### Scenario: Texto acima do limite
- **WHEN** a seleção excede 500 caracteres
- **THEN** o sistema não envia o texto ao provedor e solicita uma seleção menor

### Requirement: Traduções usam somente conteúdo da conversa
O sistema SHALL aceitar tradução somente para texto que pertença a uma mensagem da conversa da conta autenticada e esteja relacionado à prática. O servidor SHALL validar a conversa, a propriedade, a mensagem e a seleção antes de solicitar a tradução. Conteúdo fora da conversa SHALL NOT ser aceito por esta capacidade.

#### Scenario: Seleção da conversa atual
- **WHEN** a pessoa solicita traduzir uma seleção contida em mensagem elegível da própria conversa
- **THEN** o sistema aceita a solicitação e retorna a tradução contextual

#### Scenario: Seleção alterada ou externa
- **WHEN** a pessoa envia texto que não pertence à mensagem identificada ou tenta traduzir conteúdo externo à conversa
- **THEN** o sistema rejeita a solicitação sem encaminhar o texto ao provedor

#### Scenario: Conteúdo de outra conta
- **WHEN** a seleção pertence a uma conversa de outra conta
- **THEN** o sistema não revela nem traduz o conteúdo

### Requirement: Tradução é ajuda independente do turno
O sistema SHALL apresentar tradução somente após ação explícita da pessoa. Uma tradução SHALL permanecer associada à mensagem de origem para reaparecer quando a conversa for reaberta, mas SHALL NOT criar uma mensagem de tutor, alterar a sequência da conversa ou incrementar a contagem de desvios de escopo. Solicitações de tradução SHALL respeitar os limites Redis de tutoria por IP e por conta.

#### Scenario: Tradução solicitada
- **WHEN** a pessoa usa a ação de tradução disponível para uma mensagem ou seleção
- **THEN** o sistema solicita somente a tradução contextual e não adiciona um novo turno de conversa

#### Scenario: Histórico reaberto
- **WHEN** a pessoa reabre uma conversa com traduções já solicitadas
- **THEN** o sistema mostra as traduções junto às mensagens correspondentes

#### Scenario: Limite de uso excedido
- **WHEN** a pessoa excede o limite de chamadas de tutoria aplicável às traduções
- **THEN** o sistema não chama o provedor e informa que ela precisa aguardar