## Purpose

Permitir que a pessoa crie uma conta e entre na aplicação com a identidade Google, preservando o vínculo do histórico com a conta existente quando os métodos de acesso forem associados.

## ADDED Requirements

### Requirement: Entrar e criar conta com Google
O sistema SHALL permitir iniciar a entrada com Google nas telas de login e cadastro. Uma identidade Google reconhecida SHALL abrir a conta associada ao identificador estável `sub`; uma identidade nova com e-mail verificado SHALL criar uma conta sem senha local.

#### Scenario: Nova pessoa cria uma conta
- **WHEN** a pessoa conclui a autenticação Google e o identificador ainda não está associado a uma conta
- **THEN** o sistema SHALL criar uma conta vinculada ao `sub` e iniciar uma sessão autenticada

#### Scenario: Pessoa retorna com identidade Google vinculada
- **WHEN** a pessoa conclui a autenticação com um `sub` já vinculado
- **THEN** o sistema SHALL iniciar uma sessão para a conta existente e manter suas conversas acessíveis

#### Scenario: Google não fornece e-mail verificado
- **WHEN** a resposta verificada do Google não contém e-mail verificado ou identificador `sub`
- **THEN** o sistema SHALL rejeitar a autenticação sem criar ou autenticar uma conta

### Requirement: Vincular Google a uma conta com senha
O sistema SHALL exigir a senha local correta antes de associar uma identidade Google nova a uma conta existente com o mesmo e-mail. A vinculação SHALL preservar o identificador e os dados da conta local.

#### Scenario: E-mail já pertence a uma conta local
- **WHEN** uma identidade Google não vinculada retorna com o e-mail de uma conta que possui senha
- **THEN** o sistema SHALL pedir a senha local e SHALL adiar a vinculação até a senha ser confirmada

#### Scenario: Senha incorreta ou tentativa cancelada
- **WHEN** a pessoa envia uma senha incorreta ou cancela a vinculação pendente
- **THEN** o sistema SHALL manter a conta sem vínculo novo e SHALL deixar a sessão não autenticada

#### Scenario: Senha correta confirma a vinculação
- **WHEN** a pessoa confirma a senha local correta para a identidade Google pendente
- **THEN** o sistema SHALL associar o `sub` à conta local e iniciar uma sessão nessa conta

### Requirement: Proteção do fluxo Google
O sistema SHALL validar a resposta de autenticação Google e proteger o fluxo contra falsificação, replay e fixação de sessão. Credenciais, códigos OAuth e tokens SHALL permanecer no backend e SHALL NOT aparecer em logs.

#### Scenario: Resposta Google válida
- **WHEN** o callback contém uma resposta válida para a tentativa iniciada na mesma sessão
- **THEN** o sistema SHALL consumir essa tentativa uma única vez e rotacionar o identificador da sessão antes de autenticar

#### Scenario: Estado incorreto, expirado ou repetido
- **WHEN** o callback não corresponde a uma tentativa pendente válida da sessão
- **THEN** o sistema SHALL rejeitar a resposta sem criar sessão autenticada

### Requirement: Configuração opcional do provedor
O sistema SHALL habilitar a entrada Google apenas quando Client ID e Client Secret válidos estiverem configurados no backend. Sem a configuração, SHALL manter login e cadastro por e-mail e senha disponíveis e ocultar a ação Google.

#### Scenario: Google não configurado
- **WHEN** as credenciais Google não estão configuradas
- **THEN** o sistema SHALL informar pelo estado de autenticação que Google está indisponível e SHALL continuar oferecendo os fluxos por senha

#### Scenario: Credenciais configuradas
- **WHEN** ambas as credenciais Google estão configuradas e a aplicação inicia
- **THEN** o sistema SHALL expor a ação Google e aceitar somente o callback associado à configuração do ambiente
