## Purpose

Oferece uma biblioteca de práticas que a pessoa pode rever e continuar em outro momento, preservando a relação entre cada conversa, sua conta, o tema gramatical e o nível escolhido.

## ADDED Requirements

### Requirement: Conversas e mensagens persistem por conta
O sistema SHALL armazenar conversas e mensagens aceitas no PostgreSQL, associando cada conversa à conta que a criou. Uma conversa SHALL manter o tema, o nível, o título, a data de criação, a última atividade, as mensagens em ordem e a síntese quando disponível. Mensagens do tutor SHALL preservar feedback, pergunta e correção estruturados.

#### Scenario: Nova prática
- **WHEN** uma pessoa autenticada inicia uma prática com tema e nível válidos
- **THEN** o sistema cria uma conversa identificável, salva as configurações escolhidas e apresenta o primeiro turno do tutor

#### Scenario: Turno concluído
- **WHEN** o tutor responde a uma mensagem elegível da pessoa
- **THEN** o sistema armazena a mensagem da pessoa e o turno estruturado do tutor uma única vez e atualiza a atividade da conversa

#### Scenario: Retomar conversa
- **WHEN** a pessoa abre uma conversa existente de sua conta
- **THEN** o sistema mostra as mensagens em ordem, restaura tema e nível originais e permite continuar a conversa

#### Scenario: Acesso por outra conta
- **WHEN** uma conta solicita ler, continuar, renomear ou excluir uma conversa pertencente a outra conta
- **THEN** o sistema não revela o conteúdo nem permite a operação

### Requirement: Lista de conversas e títulos
O sistema SHALL apresentar as conversas da conta em ordem decrescente de atividade, mostrando um título e informação suficiente para identificar cada prática. Uma conversa nova SHALL receber um título automático relacionado ao tema e ao início da conversa, que a pessoa poderá editar. Títulos editados SHALL ter de 1 a 60 caracteres após a remoção de espaços externos.

#### Scenario: Abrir a biblioteca
- **WHEN** a pessoa autenticada abre o histórico
- **THEN** o sistema apresenta suas conversas mais recentes primeiro e permite iniciar uma nova prática

#### Scenario: Título automático e renomeação
- **WHEN** a conversa recebe seu primeiro turno da pessoa ou a pessoa escolhe renomeá-la
- **THEN** o sistema apresenta um título curto relacionado à prática e salva a alteração autorizada

#### Scenario: Título inválido
- **WHEN** a pessoa tenta salvar um título vazio ou com mais de 60 caracteres
- **THEN** o sistema mantém o título anterior e informa que o título precisa ter entre 1 e 60 caracteres

### Requirement: Exclusão de conversa
A pessoa SHALL poder excluir uma conversa própria. A exclusão SHALL remover a conversa e seus dados associados, incluindo mensagens, síntese e traduções armazenadas, e o conteúdo excluído SHALL deixar de estar disponível pelo histórico.

#### Scenario: Excluir conversa própria
- **WHEN** a pessoa confirma a exclusão de uma conversa de sua conta
- **THEN** o sistema remove a conversa e seu conteúdo associado e atualiza a lista

#### Scenario: Cancelar exclusão
- **WHEN** a pessoa cancela a confirmação de exclusão
- **THEN** o sistema preserva a conversa e seu conteúdo

### Requirement: Persistência é informada e protegida
O sistema SHALL informar que as conversas são armazenadas na conta até que sejam excluídas, restringir sua leitura e alteração à pessoa autenticada proprietária e não registrar conteúdo de conversa em logs da aplicação. O histórico completo SHALL ser preservado na aplicação; chamadas ao provedor SHALL usar apenas o contexto delimitado necessário para o turno atual.

#### Scenario: Reabrir após sair
- **WHEN** a pessoa encerra a sessão e mais tarde entra novamente na mesma conta
- **THEN** suas conversas não excluídas continuam disponíveis

#### Scenario: Conteúdo em logs
- **WHEN** uma rota salva ou carrega mensagens
- **THEN** a aplicação não escreve o corpo, o texto das mensagens, as correções ou as traduções nos logs