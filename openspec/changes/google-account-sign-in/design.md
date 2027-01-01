## Context

Veja `proposal.md` para a motivação e `specs/google-sign-in/spec.md` para o comportamento. O backend já usa sessões Express em Redis, rotaciona o identificador da sessão após login e cadastro, e aplica validação de origem nas operações que alteram estado. O PostgreSQL tem `users.email` único e `password_hash NOT NULL`. O frontend apresenta login e cadastro no mesmo painel.

## Goals / Non-Goals

**Goals:**
- Reutilizar as sessões, contas e histórico existentes.
- Validar a identidade Google no backend e manter o navegador sem tokens do provedor.
- Fazer cadastro Google novo, login Google e vinculação confirmada por senha para uma conta local.

**Non-Goals:**
- Solicitar escopos para Google APIs além de `openid email`.
- Guardar access tokens ou refresh tokens do Google.
- Alterar confirmação de e-mail, recuperação de senha ou o fluxo do tutor.

## Decisions

1. **Usar OpenID Connect Authorization Code com PKCE no backend.** Adicionar `openid-client` como dependência de runtime. A sessão Redis guarda `state`, `nonce`, verifier PKCE e expiração por até dez minutos. O callback consome a tentativa antes da troca do código, valida state, nonce, assinatura, issuer, audience e validade, e usa somente claims de um ID token verificado. O navegador recebe apenas redirecionamentos para a origem fixa configurada, nunca códigos ou tokens. O botão faz POST local para obter a URL de autorização e então navega para Google.

2. **Identificar a conta Google pelo `sub`.** Adicionar `users.google_sub VARCHAR(255)` com unicidade e tornar `password_hash` anulável. Procurar primeiro por `google_sub`; para uma identidade nova, normalizar o e-mail verificado e tentar criar a conta. Se o e-mail colidir com conta local, guardar `sub` e e-mail pendentes na sessão Redis com validade de dez minutos. O endpoint de vinculação verifica a senha com Argon2id e atualiza a conta pelo ID; a restrição única resolve corridas entre callbacks. Nenhuma atualização automática de e-mail será feita com base em claims posteriores.

3. **Rotacionar a sessão ao autenticar.** Reutilizar `createSession` após o novo cadastro, retorno por `sub` ou vinculação. Dados transitórios ficam na sessão Redis e são apagados ao concluir, cancelar ou expirar. A sessão existente mantém seus atributos HttpOnly, SameSite=Lax, Secure em produção e duração de sete dias.

4. **Usar rotas específicas e resultados fechados.** `POST /api/auth/google/start` inicia a tentativa e usa limite por IP; `GET /api/auth/google/callback` processa a resposta; `POST /api/auth/google/link` confirma a senha; `POST /api/auth/google/cancel` limpa a vinculação pendente. O endpoint `/api/auth/me` informa se Google está habilitado e se a sessão atual tem uma vinculação pendente, com o e-mail necessário à confirmação. Erros retornam à página inicial com códigos fixos e sanitizados.

5. **Derivar os endereços de redirecionamento da configuração existente.** Em produção, formar callback e retorno do frontend a partir de `APP_ORIGIN`, que já é obrigatório. Em desenvolvimento, usar `http://localhost:8787/api/auth/google/callback` como callback e `http://localhost:5173/` como retorno. Documentar o registro exato dessas URLs no Google Cloud Console.

6. **Desabilitar Google de forma clara sem credenciais.** Se nenhuma credencial estiver configurada, omitir o botão. Se só uma estiver preenchida, falhar a validação de configuração para evitar um estado parcialmente preparado. Manter o formulário por senha disponível.

## Risks / Trade-offs

- [Colisão de e-mail pode associar históricos à conta errada] → exigir a senha local antes de qualquer vínculo e usar o ID de conta já existente.
- [Callbacks concorrentes podem tentar criar a mesma identidade] → restringir `google_sub` no PostgreSQL e recuperar pelo `sub` após conflito único.
- [Tentativa OAuth pode ficar abandonada na sessão] → expirar em dez minutos, apagar ao consumir e deixar a sessão autenticada ser rotacionada após sucesso.
- [Desenvolvimento e produção usam callback URLs distintas] → documentar credenciais separadas e o callback exato de cada ambiente.

## Migration Plan

1. Aplicar uma migração transacional aditiva: adicionar `google_sub` único e remover a obrigatoriedade de senha. As linhas existentes conservam o hash e o ID.
2. Adicionar a dependência, rotas, campos de sessão e fluxo de interface. Sem credenciais Google, a versão continua iniciando com autenticação por senha.
3. Configurar Client ID, Client Secret e URIs autorizadas em credenciais de teste antes de experimentar a autenticação. Configurar credenciais e domínio aprovados de produção antes de habilitar o botão publicamente.
4. Publicar backend, frontend e migração juntos. Em rollback, manter a coluna e os dados. Uma versão anterior pode ignorar `google_sub`, mas não pode autenticar contas Google sem senha.
