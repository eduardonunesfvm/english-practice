## Purpose

Mantém o tutor dedicado à prática de inglês e ao tema escolhido, oferecendo uma saída curta para desvios e limitando chamadas ao modelo quando uma conversa insiste em assuntos alheios ao aprendizado.

## ADDED Requirements

### Requirement: Respostas permanecem no escopo da prática
O sistema SHALL responder a mensagens relacionadas ao aprendizado de inglês e ao tema gramatical selecionado, no nível escolhido. Pedidos de significado, tradução contextual, explicação gramatical ou esclarecimento em português brasileiro SHALL ser considerados relacionados à prática.

#### Scenario: Resposta relacionada
- **WHEN** a pessoa responde ao exercício ou pergunta sobre uma frase, palavra ou estrutura relacionada ao tema
- **THEN** o tutor continua a prática de acordo com o tema e o nível selecionados

#### Scenario: Esclarecimento em português
- **WHEN** a pessoa pede em português brasileiro ajuda para entender uma instrução ou conteúdo de inglês da conversa
- **THEN** o sistema oferece ajuda concisa e mantém a conversa de prática em inglês

### Requirement: Desvio recebe redirecionamento curto
O sistema SHALL identificar mensagens sem relação com o aprendizado de inglês ou com a prática ativa e SHALL devolver um redirecionamento breve sem responder ao assunto alheio. Cada desvio SHALL ser registrado na conversa como uma tentativa fora de escopo. A contagem consecutiva SHALL ser reiniciada por um turno relacionado à prática.

#### Scenario: Primeiro desvio
- **WHEN** a pessoa pergunta sobre um assunto sem relação com a prática ativa
- **THEN** o sistema não responde ao assunto, orienta brevemente a retomar o tema e registra uma tentativa consecutiva fora de escopo

#### Scenario: Retorno à prática
- **WHEN** a pessoa envia um turno relacionado à prática após um desvio
- **THEN** o sistema continua normalmente e reinicia a contagem consecutiva de desvios

### Requirement: Conversa é pausada após desvios repetidos
O sistema SHALL pausar a conversa após duas tentativas consecutivas fora de escopo. Enquanto estiver pausada, a conversa SHALL aceitar leitura e exclusão, mas SHALL NOT fazer novas chamadas de tutoria ao provedor. A pessoa poderá começar outra prática para continuar.

#### Scenario: Segundo desvio consecutivo
- **WHEN** uma segunda tentativa consecutiva fora de escopo é identificada
- **THEN** o sistema registra o redirecionamento final e marca a conversa como pausada

#### Scenario: Envio em conversa pausada
- **WHEN** a pessoa envia uma nova resposta para uma conversa pausada
- **THEN** o sistema informa que a prática foi pausada e oferece iniciar outra, sem chamar o provedor

#### Scenario: Tradução após pausa
- **WHEN** a pessoa solicita a tradução de conteúdo elegível já salvo em uma conversa pausada
- **THEN** o sistema permite a tradução conforme os limites da capacidade de tradução sem reativar a tutoria