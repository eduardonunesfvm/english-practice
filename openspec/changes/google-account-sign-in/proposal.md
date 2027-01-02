## Why

O cadastro e o login hoje exigem uma senha local, o que aumenta o atrito para entrar. A autenticação com Google deve permitir criar uma conta e voltar à prática sem senha adicional, mantendo o histórico vinculado à mesma conta.

## What Changes

- Adicionar autenticação Google por OpenID Connect nas telas de entrada e cadastro.
- Criar uma migração aditiva para registrar o identificador estável do Google e permitir contas sem senha.
- Exigir confirmação da senha local antes de vincular um Google a uma conta existente com o mesmo e-mail.
- Configurar credenciais Google somente no backend e documentar os redirecionamentos de desenvolvimento e produção.

## Capabilities

### New Capabilities
- `google-sign-in`: autenticação, criação de conta e vinculação de identidade Google às contas locais existentes.

### Modified Capabilities
- Nenhuma.

## Impact

- Backend de autenticação, sessões Redis, API e migrações PostgreSQL.
- Interface de autenticação, cliente HTTP, dependências e configuração local.
- README e configuração do cliente OAuth no Google.
