## 1. Dados e configuração

- [x] 1.1 Adicionar migração aditiva para `users.google_sub`, unicidade e `password_hash` anulável; manter todas as contas, hashes e IDs existentes.
- [x] 1.2 Adicionar `openid-client` como dependência de runtime e configurar descoberta do provedor, callback e inicialização apenas com credenciais completas.
- [x] 1.3 Acrescentar os campos transitórios tipados de OAuth e vinculação à sessão Redis e documentar as novas variáveis no `.env.example`.

## 2. API de autenticação

- [x] 2.1 Implementar início Authorization Code com PKCE e limites Redis por IP.
- [x] 2.2 Validar e consumir callback OAuth de uso único, verificar claims de ID token e lidar com cadastro Google, login Google, colisão de e-mail e erros do provedor.
- [x] 2.3 Implementar confirmação de senha local e cancelamento da vinculação, incluindo atualização concorrente segura e rotação da sessão após sucesso.
- [x] 2.4 Expor configuração e estado de vinculação em `/api/auth/me`, mantendo mensagens genéricas e sem registrar códigos ou tokens.

## 3. Interface e documentação

- [x] 3.1 Adicionar botão Google conforme as diretrizes de marca e fluxo de senha para confirmar a vinculação; ocultar a opção quando o backend informar que está desabilitada.
- [x] 3.2 Tratar sucesso, cancelamento, expiração e falhas do provedor sem expor dados sensíveis e com suporte a teclado e telas estreitas.
- [x] 3.3 Atualizar README e `.env.example` com configuração de credenciais, URIs de callback, ambiente local e preparação de produção.
- [x] 3.4 Executar verificação de build TypeScript e Vite, sem executar testes automatizados.
