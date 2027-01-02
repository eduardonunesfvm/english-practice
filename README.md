# Prática de inglês por conversa

> Protótipo open source em desenvolvimento. O nome do produto e a licença do repositório ainda estão em aberto.

Um site para praticar inglês em conversas curtas orientadas por um conceito gramatical, como Past Perfect. A pessoa escolhe o tema e o nível, conversa em inglês com um tutor de IA e recebe feedback claro em português brasileiro.

## Estado do projeto

O MVP oferece cadastro e login por e-mail e senha ou conta Google, seleção de tópico e nível, conversas por texto salvas na conta, correções, traduções contextuais e sínteses. O tutor usa GPT-6 Luna pela API OpenAI. No serviço publicado, o responsável pelo deployment fornece a chave e assume o custo; quem pratica não precisa de chave própria.

O catálogo oferece 28 conceitos gramaticais, de tempos verbais e condicionais a modais, comparativos, voz passiva, discurso indireto e orações relativas. A pessoa também escolhe entre os níveis A1, A2, B1, B2, C1 e C2. Voz, confirmação de e-mail, recuperação de senha e exclusão de conta ainda não existem.

## Produto e experiência

A proposta é transformar um ponto de gramática em uma prática conversacional. O tutor mantém a conversa em inglês e oferece correções concisas em pt-BR. Ele pode reagir sem pergunta em alguns turnos, mas deixa um convite contextual para a pessoa continuar; respostas curtas recebem uma retomada fácil e despedidas explícitas são respeitadas. Quando ajuda a conversa, faz no máximo uma pergunta de continuidade. O conceito gramatical guia a sessão sem obrigar cada resposta a virar um exercício; correções distinguem erros de alternativas apenas mais naturais e preservam o sentido que a pessoa quis expressar.

Cada conversa, mensagem, correção, síntese e tradução fica vinculada à conta no PostgreSQL até que a pessoa exclua a conversa. A aplicação envia à OpenAI o contexto necessário para responder, sintetizar ou traduzir. As chamadas usam `store: false`, mas isso não elimina as políticas de tratamento e monitoramento de dados do provedor. A exclusão remove os registros ativos associados em cascata; a retenção de backups segue a configuração do serviço de hospedagem.

## Arquitetura

Consulte o [system design](docs/system-design.md), o [histórico de decisões](docs/decisoes.md) e o [fluxo do projeto](docs/fluxo-do-projeto.md).

~~~mermaid
flowchart LR
  U[Estudante] --> UI[React no navegador]
  UI -->|login e prática| API[API Express]
  API --> PG[(PostgreSQL<br/>contas e conversas)]
  API --> RD[(Redis<br/>sessões e limites)]
  API -->|contexto necessário| AI[OpenAI Responses API<br/>GPT-6 Luna]
  AI --> API --> UI
~~~

- **Interface:** React, TypeScript e Vite; escolha de tópico e nível, conversa, feedback e síntese.
- **Autenticação:** conta individual por e-mail e senha ou conta Google. O cadastro por senha exige 8 a 128 caracteres, com ao menos uma letra maiúscula; não exige caractere especial. A validação acontece na interface e no servidor. Senhas são armazenadas como hash Argon2id, nunca em texto puro. Contas Google não precisam de senha local e são identificadas pelo identificador estável do Google. Antes de associar Google a uma conta local com o mesmo e-mail, a pessoa confirma a senha da conta existente. Não há organizações ou modelo multi-tenant.
- **Banco de dados:** PostgreSQL guarda contas e conversas. Cada conversa pertence a uma conta e contém tema, nível, título, estado, mensagens estruturadas, síntese e traduções. Excluir uma conversa apaga mensagens e traduções associadas em cascata. As migrações `001_users`, `002_conversations`, `003_translation_cache_hash`, `004_google_authentication` e `005_google_sub_constraint` são aplicadas na inicialização do servidor.
- **Sessões:** o Express usa cookie HttpOnly e SameSite=Lax; em produção, o cookie também é Secure. O identificador e os dados mínimos da sessão ficam no Redis por até sete dias.
- **Limites de uso:** Redis compartilha contadores entre instâncias. Cadastro: 5 tentativas por hora e por IP; login: 10 tentativas a cada 15 minutos e por IP; chamadas de tutoria, síntese e tradução: 25 a cada 15 minutos, tanto por IP quanto por conta. O limite de tutoria é configurável e é compartilhado entre conversas.
- **Tutor e filtro de escopo:** a API valida tema, nível, tamanho e ordem dos turnos carregados do banco. Cada prática aceita até 31 mensagens, com até 2.000 caracteres por resposta. O Luna classifica se a resposta está relacionada à prática na mesma chamada de tutoria. O servidor substitui uma resposta fora de escopo por um redirecionamento fixo e pausa aquela conversa após dois desvios consecutivos.
- **Tradução contextual:** a pessoa solicita a tradução de uma mensagem da conversa ou seleciona até 500 caracteres de uma mensagem elegível. O servidor confirma a propriedade e o trecho exato antes de chamar o provedor; traduções repetidas idênticas são reutilizadas. Texto colado fora da conversa não é aceito.
- **Privacidade e logs:** mensagens e traduções ficam no PostgreSQL, nunca no Redis ou nos logs da aplicação. O servidor envia à OpenAI somente o contexto delimitado necessário à chamada solicitada, usando `store: false`. As políticas de dados do provedor continuam aplicáveis.

Os limites reduzem uso acidental e abuso simples; não formam um limite global de gastos nem impedem abuso distribuído. Os dois primeiros desvios ainda exigem uma chamada de classificação e podem gerar custo. Criar novos chats não zera os limites compartilhados por IP e conta. O responsável pelo serviço deve acompanhar o consumo e configurar limites de faturamento no provedor.

## Contas e segurança

- Senhas locais têm entre 8 e 128 caracteres, com ao menos uma letra maiúscula e sem exigência de caractere especial. Elas são protegidas com Argon2id, configurado com 19 MiB de memória, duas iterações e paralelismo 1 — os parâmetros mínimos recomendados pelo [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- Sessões são renovadas no login, cadastro e autenticação Google para reduzir risco de fixação de sessão.
- A autenticação Google valida o token no backend, usa o identificador estável `sub` e exige e-mail verificado para novas contas. Códigos OAuth e tokens não são persistidos nem registrados.
- A API exige origem confiável nas operações que alteram estado.
- Redis é necessário para sessões e rate limits; PostgreSQL é necessário para contas e histórico de conversas.
- Ainda não há confirmação de e-mail, recuperação de senha ou exclusão de conta. Se perder a senha, a pessoa não poderá recuperar o acesso por conta própria nesta versão.
- Use um segredo de sessão aleatório com pelo menos 32 caracteres. Em produção, publique a aplicação em HTTPS e configure a origem pública e o proxy confiável de acordo com o seu provedor de hospedagem.

A chave OpenAI é um segredo exclusivo do servidor, chamado OPENAI_API_KEY. Nunca a coloque no frontend, em uma variável VITE_, no Git ou em screenshots. A API do OpenAI é cobrada separadamente do plano ChatGPT. store: false evita manter estado de aplicação da resposta, mas não desativa todos os registros de monitoramento contra abuso. A OpenAI descreve controles e retenção na [documentação de dados da API](https://developers.openai.com/api/docs/guides/your-data).

## Executar localmente

Requisitos: Node.js 22+, npm e Docker com Docker Compose.

1. Instale as dependências e crie o arquivo de ambiente local:

   ~~~powershell
   npm install
   Copy-Item .env.example .env
   ~~~

2. Inicie Postgres e Redis para desenvolvimento:

   ~~~powershell
   docker compose up -d
   ~~~

   As portas são vinculadas a 127.0.0.1. A senha definida no compose é apenas para desenvolvimento; não reutilize essa configuração em produção.

3. Gere um valor aleatório para SESSION_SECRET:

   ~~~powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ~~~

   Copie a saída para SESSION_SECRET no arquivo .env. Adicione uma chave em OPENAI_API_KEY se quiser testar as chamadas ao tutor. A chave precisa ter acesso à API e faturamento habilitado; um plano ChatGPT Plus, por si só, não inclui créditos de API.

   Para testar a entrada Google, crie credenciais OAuth de aplicação web no Google Cloud Console, preencha GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no `.env` e autorize exatamente `http://localhost:8787/api/auth/google/callback` como URI de redirecionamento. Sem ambas as credenciais, o botão Google fica oculto e a autenticação por senha continua disponível. Se apenas uma estiver definida, a API não inicia.

4. Rode a aplicação:

   ~~~powershell
   npm run dev
   ~~~

   Abra o endereço Vite mostrado no terminal, normalmente http://localhost:5173. O comando inicia o servidor da API em http://localhost:8787. A aplicação cria as tabelas necessárias ao iniciar.

Sem OPENAI_API_KEY, a tela de conta e a prática local continuam acessíveis, mas o servidor responde que o tutor está indisponível. O projeto ignora o arquivo .env pelo Git; nunca faça commit de chaves ou segredos.

As migrações são aditivas e rodam em uma transação na inicialização. Em rollback de aplicação, mantenha as tabelas e os dados de conversas; uma versão anterior pode continuar servindo login, mas não oferece o histórico. Não remova tabelas como parte de rollback. A migração de hash de traduções é sequencial e preenche registros já existentes antes de trocar a chave de cache.

## Produção

Configure no ambiente do servidor:

- DATABASE_URL — conexão Postgres.
- REDIS_URL — conexão Redis.
- SESSION_SECRET — segredo aleatório com pelo menos 32 caracteres.
- APP_ORIGIN — origem pública exata da aplicação, por exemplo https://practice.example.com.
- OPENAI_API_KEY — chave com faturamento da API habilitado.
- PORT — porta HTTP, se a hospedagem exigir.
- TUTOR_RATE_LIMIT — chamadas do tutor permitidas por conta e por IP em 15 minutos.
- TRUST_PROXY — configure somente conforme a topologia e as orientações do provedor.
- GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET — credenciais OAuth de aplicação web, opcionais, exclusivas do backend e usadas em conjunto. Registre `${APP_ORIGIN}/api/auth/google/callback` como URI de redirecionamento autorizada no Google Cloud Console; configure um projeto OAuth separado para teste e produção.

Compile e inicie:

~~~bash
npm run build
npm start
~~~

O comando de produção força NODE_ENV=production, exige APP_ORIGIN e usa cookies Secure. Ao terminar TLS em um proxy, configure TRUST_PROXY conforme a hospedagem para que a aplicação reconheça a conexão HTTPS e o IP de origem. Não exponha diretamente a configuração local do compose.

Sem credenciais Google, a aplicação mantém o acesso por e-mail e senha. Para disponibilizar Google em produção, configure as duas variáveis no ambiente do backend e autorize o callback HTTPS `${APP_ORIGIN}/api/auth/google/callback` e o domínio público da aplicação no projeto OAuth de produção.

## Deploy e rollback

O runbook de staging, publicação da imagem pelo digest e ensaio de rollback está em [docs/railway-deploy-rollback.md](docs/railway-deploy-rollback.md). Produção permanece separada até staging passar pelos checks de autenticação e persistência.

## Contribuições, nome e licença

O repositório está sendo preparado para publicação. O nome do produto e a licença open source ainda não foram decididos; não presuma uma licença até que ela seja incluída. Preserve no README a distinção entre o que existe e o que está planejado. Não inclua chaves, senhas, dados pessoais ou conversas em commits.

As decisões visuais estão em DESIGN.md e os tokens usados pelo Impeccable em .impeccable/design.json. Os arquivos de DM Sans em src/assets/fonts são distribuídos sob SIL Open Font License 1.1; consulte src/assets/fonts/OFL.txt. A licença da fonte não define a licença deste repositório.

Use Conventional Commits em inglês e atualize a documentação quando o comportamento, a arquitetura ou os comandos mudarem.

### Verificações e releases

Use Node.js 22.13 ou posterior para rodar o linter. Para mudanças de código, rode `npm ci`, `npm run lint` e `npm run build`. O CI exige build e lint, Gitleaks e revisão de dependências nos PRs para `develop` e `master`. A revisão de dependências bloqueia vulnerabilidades altas ou críticas introduzidas pelo PR. A auditoria npm semanal cobre a árvore completa e o conjunto de produção em verificações separadas. Alertas preexistentes são tratados em PRs de correção.

As atualizações regulares do Dependabot miram `develop`. Se o Dependabot abrir uma correção de segurança para `master`, leve a mudança a `develop` ou abra um hotfix conforme o fluxo do AGENTS.md. Registre a revisão dos agentes no PR com o SHA revisado.

Escolha a versão da release em SemVer. Depois de validar o deploy em produção, associe uma tag `vX.Y.Z` ao commit de `master` implantado e registre o digest da imagem. Na página Releases do GitHub, selecione essa tag e a versão anterior e gere as notas automaticamente. Os rótulos `security`, `enhancement`, `bug`, `dependencies` e `documentation` organizam a lista de PRs.
