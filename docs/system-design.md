# System design

Este documento descreve a arquitetura implementada. Consulte o [histórico de decisões](decisoes.md) para o contexto das escolhas, o [README](../README.md) para configuração e o [runbook](railway-deploy-rollback.md) para operar os ambientes.

## Componentes e fronteiras

```mermaid
flowchart LR
  UI[Navegador: React, TypeScript e Vite] --> API[API Node.js e Express]
  API --> PG[(PostgreSQL: contas e conversas)]
  API --> RD[(Redis: sessões e limites)]
  API --> OAuth[Google OAuth]
  API --> Tutor[TutorProvider]
  Tutor --> OpenAI[API OpenAI]
```

- O navegador apresenta a interface e chama a API. Credenciais e integração com o modelo ficam no backend.
- Contas por senha usam Argon2id. Contas Google são identificadas pelo `sub` do provedor. A vinculação a uma conta existente exige a confirmação da senha local.
- O PostgreSQL persiste contas, conversas, mensagens, sínteses e traduções. Operações sobre conversas são limitadas à conta autenticada. Excluir uma conversa remove os registros dependentes.
- Redis armazena sessões e contadores de rate limiting. O cookie de sessão usa `HttpOnly` e `SameSite=Lax`, com `Secure` em produção.
- `TutorProvider` isola a integração com a OpenAI. A API recupera o contexto no servidor, valida a saída do modelo e persiste o turno. Sem chave, a aplicação continua disponível com o tutor desabilitado.

## Ambientes e entrega

```mermaid
flowchart LR
  D[Merge em develop] --> G[Imagem no GHCR]
  G --> S[Staging no Railway]
  S --> A[Prontidão e registro do SHA e digest]
  A --> H[Homologação e PR para master]
  H --> P[Produção no Railway com o mesmo digest]
```

- Staging e produção têm PostgreSQL, Redis, sessão e OAuth próprios. O workflow de staging verifica `/api/ready` para a revisão esperada e guarda o digest e o deployment ID.
- A versão `v0.1.0` foi publicada diretamente no Railway com o digest aprovado em staging. A etapa automática de troca da imagem em produção continua pendente por uma rejeição de autorização da Railway.
- O rollback da aplicação reaplica um digest saudável anterior. Foi ensaiado em staging e depende da compatibilidade da versão anterior com as migrações já aplicadas.
