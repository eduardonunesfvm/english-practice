# Deploy e rollback no Railway

Este runbook descreve o caminho de uma mudança até staging e produção e como voltar a uma versão anterior sem desfazer dados.

## Estado atual

- O projeto Railway `english-practice` tem ambientes `staging` e `production`, com serviços web, PostgreSQL e Redis em cada ambiente.
- As instâncias e volumes de PostgreSQL e Redis são separados por ambiente. Uma conversa criada em staging não aparece em produção.
- Staging acompanha o último merge validado em `develop`. Para consultar o digest, a revisão e o deployment do último deploy automático, use o artefato `staging-deployment-metadata` do run bem-sucedido mais recente do evento `push` em `develop` no workflow **Container image**. PRs e pushes em `master` não geram esse artefato de staging.
- A [release v0.1.0](https://github.com/eduardonunesfvm/english-practice/releases/tag/v0.1.0) foi publicada diretamente no Railway com o digest validado em staging. A API confirmou a configuração do login Google e do tutor em produção. A etapa automática de troca da imagem continua pendente por uma rejeição de autorização da Railway.
- O domínio gerado de produção é `https://web-production-ef864f51.up.railway.app`.

## Caminho de CI/CD

1. Um PR para `develop` ou `master` executa os checks do repositório e valida o build Docker sem publicar imagem.
2. Ao integrar em `develop`, o workflow constrói a imagem com o SHA do commit, publica uma tag exclusiva no GHCR e registra o digest. O job de staging baixa pelo digest, atualiza o serviço com `serviceInstanceUpdate` indicando o `environmentId`, inicia um deployment e espera `/api/ready` confirmar o SHA embutido na imagem.
3. Depois de staging aprovado, abra o PR de release de `develop` para `master` e use **Create a merge commit**. O segundo pai do merge é o commit de `develop` validado. O check `Validate container` no PR também encontra o último run de container desse SHA em `develop` e bloqueia o merge se ele não tiver terminado com sucesso. No push em `master`, o workflow repete a verificação. O job de staging só envia o artefato `staging-deployment-metadata` depois do health check; ele guarda o digest exato e o deployment ID. Produção baixa esse artefato e promove pelo digest registrado. Uma tag GHCR que tenha sido movida não altera o artefato de release.
4. Um hotfix integrado por squash em `master` não tem um segundo pai com imagem de staging. Nesse caso, o workflow constrói e publica a imagem do commit de hotfix e implanta esse digest depois dos checks do PR.
5. Cada job mantém seu próprio grupo de concorrência (`railway-staging` e `railway-production`) e usa a origem, IDs e Project Access Token do GitHub Environment correspondente.

O script `scripts/deploy-railway.mjs` faz uma única atualização de imagem e uma chamada de deploy. Em seguida, confirma que o deployment mais recente continua sendo o iniciado pelo job e verifica `/api/ready` até receber o SHA esperado. O job falha se Railway rejeitar a chamada, se o deployment mudar ou se a revisão/health check não corresponder.

### Configuração dos ambientes

No GitHub, os environments `staging` e `production` precisam ter estas variables:

- `APP_ORIGIN`
- `RAILWAY_PROJECT_ID`
- `RAILWAY_ENVIRONMENT_ID`
- `RAILWAY_SERVICE_ID`

O environment `production` está restrito ao branch `master`. Os dois environments do GitHub têm o secret `RAILWAY_TOKEN`. A presença do secret não garante autorização para trocar a imagem no Railway. Enquanto a troca automática em produção estiver bloqueada, siga o PR de release e aplique diretamente no serviço web de produção o digest do artefato homologado. Registre o deploy e seu resultado na release. Nunca copie um token para Git, workflow, issue ou comentário.

No serviço web de cada ambiente, use PostgreSQL, Redis e `SESSION_SECRET` próprios. Configure `NODE_ENV=production`, `PORT=8080`, `TRUST_PROXY` conforme a topologia Railway e `APP_ORIGIN` com o domínio daquele ambiente. Em produção, configure `OPENAI_API_KEY` se o tutor deve responder. Para login Google de produção, crie um cliente OAuth separado e configure `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` juntos. Autorize exatamente `https://web-production-ef864f51.up.railway.app/api/auth/google/callback` no Google Cloud Console. O cliente de staging não deve ser reutilizado em produção.

Antes de liberar uma versão em produção, confirme os segredos funcionais exigidos, os checks do PR e as verificações rápidas após o deploy.

## Ensaio de rollback realizado em staging

O rollback de aplicação é uma nova implantação do digest anterior. Assim, a configuração atual e os serviços de dados permanecem no lugar.

- Versão anterior: digest `sha256:97c61bc3af821d6a7080b9c22c1d73439a2e5b71f652672005c9d8eaa4293c78`, revisão `bdd59717e780bf3e21434759684db400450f2d3e`, deployment `411d58a7-6a96-4245-ab16-e5c757b41638`.
- O endpoint `/api/ready` respondeu `200` e a verificação de interface encontrou `.google-sign-in-button` com o texto “Continuar com Google”.
- Ao final do ensaio, em 2027-01-01, staging foi restaurado ao digest `sha256:72a3bd45ff79dba493ca1a626d53398c75d7a3486e8bafb8079944bc6e910666`, revisão `07255ded537538fe8f28dc8d4d27a70618bdaf58`, deployment `0bd0b2fd-5c51-43e8-9a19-bb3659c77b3d`. Esse digest e deployment foram o estado corrente após o rollback manual até o próximo deploy automático de staging. Para consultar o estado do último deploy automático atual, use o artefato desse run.
- A API respondeu `200` na revisão esperada e a opção de login Google continuou visível após o retorno.

Para repetir o ensaio, abra Deployments do serviço web no ambiente `staging` e use **Redeploy** sobre a implantação anterior saudável. O botão **Rollback** do Railway pode restaurar também variáveis customizadas; compare-as com a configuração atual antes de usá-lo. Não remova nem restaure PostgreSQL ou Redis durante um rollback normal da aplicação. Um rollback manual não atualiza o artefato do GitHub Actions: registre o digest, revisão e deployment restaurados no histórico de releases e trate esse registro como estado corrente até o próximo deploy automático de staging.

## Verificações de staging e produção

Use dados sintéticos. Confirme health check, login por senha, login Google e vinculação com senha quando o OAuth do ambiente estiver configurado, persistência de conversa e resposta do tutor quando a chave OpenAI estiver configurada. Registre para cada release o commit, o digest OCI, o deployment ID e o resultado das verificações.

Migrações são aditivas. O rollback do app nunca remove tabelas ou restaura dados. Mudanças incompatíveis de schema precisam de uma migração em fases e ensaio próprio; restaurar backup é outro procedimento e deve ser validado numa cópia isolada.
