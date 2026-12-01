## Purpose

Define uma política de senha clara no cadastro e oferecer feedback imediato para que a pessoa consiga criar, conferir e confirmar a senha sem dúvidas.

## ADDED Requirements

### Requirement: Política de senha no cadastro
O sistema SHALL aceitar no cadastro senhas com 8 a 128 caracteres, incluindo ao menos uma letra maiúscula, sem exigir caractere especial. A validação SHALL ser aplicada no cliente e no servidor com os mesmos limites e critérios.

#### Scenario: Senha atende à política
- **WHEN** a pessoa envia uma senha entre 8 e 128 caracteres com ao menos uma letra maiúscula, ainda que sem caractere especial
- **THEN** o cadastro SHALL aceitar a senha para processamento

#### Scenario: Senha fora da política
- **WHEN** a pessoa envia uma senha com menos de 8 ou mais de 128 caracteres, ou sem letra maiúscula
- **THEN** o cadastro SHALL rejeitar a senha e informar os requisitos aplicáveis

### Requirement: Visibilidade da senha durante o cadastro
O sistema SHALL oferecer um controle acessível para mostrar ou ocultar o valor digitado em cada campo de senha do cadastro, preservando o valor e o estado de foco do campo.

#### Scenario: Mostrar senha digitada
- **WHEN** a pessoa ativa o controle para mostrar a senha ou a confirmação
- **THEN** o campo correspondente SHALL exibir o valor digitado sem alterar seu conteúdo
- **AND** o controle SHALL comunicar de forma acessível que sua ação seguinte é ocultar o valor

#### Scenario: Ocultar senha digitada
- **WHEN** a pessoa ativa o controle para ocultar uma senha visível
- **THEN** o campo correspondente SHALL voltar a mascarar o valor sem limpá-lo
- **AND** o controle SHALL comunicar de forma acessível que sua ação seguinte é mostrar o valor

### Requirement: Confirmação visual das senhas
Durante o cadastro, o sistema SHALL comparar a senha e sua confirmação enquanto a pessoa digita. Quando os valores forem iguais, SHALL exibir a mensagem “As senhas coincidem.” com indicação visual verde; quando forem diferentes, SHALL exibir uma mensagem de divergência com indicação visual vermelha.

#### Scenario: Senhas coincidem
- **WHEN** a confirmação não está vazia e coincide com a senha atual
- **THEN** o sistema SHALL exibir “As senhas coincidem.” em verde

#### Scenario: Senhas divergem
- **WHEN** a confirmação não está vazia e difere da senha atual
- **THEN** o sistema SHALL exibir uma mensagem de divergência em vermelho

#### Scenario: Senha original muda após a confirmação
- **WHEN** a pessoa altera a senha original depois de digitar a confirmação
- **THEN** o estado visual SHALL ser atualizado imediatamente para refletir se os valores ainda coincidem
