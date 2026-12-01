# Prática de inglês por conversa

> Protótipo open source em desenvolvimento. O nome do produto e a licença do repositório ainda estão em aberto.

Um site para praticar inglês em conversas curtas orientadas por um conceito gramatical, como Past Perfect. A pessoa escolhe o tema e o nível, conversa em inglês com um tutor de IA e recebe feedback claro em português brasileiro.

## Estado do projeto

O MVP oferece cadastro e login por e-mail e senha, seleção de tópico e nível, conversa por texto, correções e uma síntese ao encerrar. O tutor usa GPT-6 Luna pela API OpenAI. No serviço publicado, o responsável pelo deployment fornece a chave e assume o custo; quem pratica não precisa de chave própria.

O catálogo oferece 28 conceitos gramaticais, de tempos verbais e condicionais a modais, comparativos, voz passiva, discurso indireto e orações relativas. A pessoa também escolhe entre os níveis A1, A2, B1, B2, C1 e C2. Voz, confirmação de e-mail, recuperação de senha e exclusão de conta ainda não existem.

## Produto e experiência

A proposta é transformar um ponto de gramática em uma prática conversacional. O tutor faz uma pergunta por vez, mantém a conversa em inglês e oferece correções concisas em pt-BR. Ele deve separar erros gramaticais de alternativas apenas mais naturais e preservar o sentido que a pessoa quis expressar.

As conversas não são salvas pelo projeto. O histórico fica na memória da aba e é enviado ao servidor e à OpenAI para produzir o turno seguinte ou a síntese. Fechar a aba descarta o histórico do lado do projeto; a política de retenção da OpenAI continua aplicável aos dados enviados.

## Arquitetura

~~~mermaid
flowchart LR
  U[Estudante] --> UI[React no navegador]
  UI -->|login e prática| API[API Express]
  API --> PG[(PostgreSQL<br/>contas e hashes)]
  API --> RD[(Redis<br/>sessões e limites)]
  API -->|histórico da sessão| AI[OpenAI Responses API<br/>GPT-6 Luna]
  AI --> API --> UI
~~~

- **Interface:** React, TypeScript e Vite; escolha de tópico e nível, conversa, feedback e síntese.
- **Autenticação:** conta individual por e-mail e senha. O cadastro exige senha de 12 a 128 caracteres, com uma letra maiúscula e um caractere especial; a validação acontece na interface e no servidor. As senhas são armazenadas como hash Argon2id, nunca em texto puro. Não há organizações ou modelo multi-tenant.
- **Banco de dados:** PostgreSQL guarda apenas o identificador, o e-mail normalizado, o hash de senha e a data de criação da conta. Migrações iniciais são aplicadas na inicialização do servidor.
- **Sessões:** o Express usa cookie HttpOnly e SameSite=Lax; em produção, o cookie também é Secure. O identificador e os dados mínimos da sessão ficam no Redis por até sete dias.
- **Limites de uso:** Redis compartilha contadores entre instâncias. Cadastro: 5 tentativas por hora e por IP; login: 10 tentativas a cada 15 minutos e por IP; tutoria: 25 chamadas a cada 15 minutos, tanto por IP quanto por conta. O limite de tutoria é configurável.
- **Tutor:** a API valida o tópico, o nível e o histórico antes de chamar o provedor. A integração com OpenAI fica isolada no servidor e valida a resposta estruturada antes de enviá-la à interface.
- **Histórico de prática:** fica somente na memória do navegador enquanto a aba está aberta. Não é armazenado no Postgres, no Redis, nem nos logs da aplicação.

Os limites reduzem uso acidental e abuso simples; não formam um limite global de gastos nem impedem abuso distribuído. O responsável pelo serviço deve acompanhar o consumo no provedor.

## Contas e segurança

- Senhas têm entre 12 e 128 caracteres e são protegidas com Argon2id, configurado com 19 MiB de memória, duas iterações e paralelismo 1 — os parâmetros mínimos recomendados pelo [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- Sessões são renovadas no login e no cadastro para reduzir risco de fixação de sessão.
- A API exige origem confiável nas operações que alteram estado.
- Redis é necessário para sessões e rate limits; PostgreSQL é necessário para contas.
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

4. Rode a aplicação:

   ~~~powershell
   npm run dev
   ~~~

   Abra o endereço Vite mostrado no terminal, normalmente http://localhost:5173. O comando inicia o servidor da API em http://localhost:8787. A aplicação cria as tabelas necessárias ao iniciar.

Sem OPENAI_API_KEY, a tela de conta e a prática local continuam acessíveis, mas o servidor responde que o tutor está indisponível. O projeto ignora o arquivo .env pelo Git; nunca faça commit de chaves ou segredos.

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

Compile e inicie:

~~~bash
npm run build
npm start
~~~

O comando de produção força NODE_ENV=production, exige APP_ORIGIN e usa cookies Secure. Ao terminar TLS em um proxy, configure TRUST_PROXY conforme a hospedagem para que a aplicação reconheça a conexão HTTPS e o IP de origem. Não exponha diretamente a configuração local do compose.

## Contribuições, nome e licença

O repositório está sendo preparado para publicação. O nome do produto e a licença open source ainda não foram decididos; não presuma uma licença até que ela seja incluída. Preserve no README a distinção entre o que existe e o que está planejado. Não inclua chaves, senhas, dados pessoais ou conversas em commits.

As decisões visuais estão em DESIGN.md e os tokens usados pelo Impeccable em .impeccable/design.json. Os arquivos de DM Sans em src/assets/fonts são distribuídos sob SIL Open Font License 1.1; consulte src/assets/fonts/OFL.txt. A licença da fonte não define a licença deste repositório.

Use Conventional Commits em inglês e atualize a documentação quando o comportamento, a arquitetura ou os comandos mudarem.
