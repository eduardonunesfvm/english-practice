# Deploy e rollback no Railway

Este runbook cobre a primeira etapa do deployment. O ambiente `staging` valida a imagem, o login Google e a persistência antes de qualquer implantação em produção.

## Ambientes

- O projeto Railway `english-practice` começa com `staging`. Produção será criada como ambiente separado depois do aceite do staging.
- O serviço web executa uma imagem OCI pública do GHCR. PostgreSQL e Redis ficam como serviços privados do mesmo ambiente; nenhum deles recebe domínio público.
- Os dados e credenciais de staging são separados dos de produção. Use contas e conversas sintéticas.
- O app serve o React e a API Express pelo mesmo processo. O container usa Node 22, escuta na porta `8080`, roda como usuário sem privilégios e não contém credenciais.

## Imagem e deploy de staging

1. O PR para `develop` executa CI e valida o Docker build. Após o merge, `.github/workflows/container.yml` publica `ghcr.io/eduardonunesfvm/english-practice:sha-<commit>`.
2. O workflow registra no resumo o SHA de origem e o digest `sha256`. Copie a referência completa `ghcr.io/eduardonunesfvm/english-practice@sha256:...` para o serviço web de staging.
3. Desative atualizações automáticas por tag e mantenha o serviço preso ao digest. Registre o SHA de origem, digest e ID do deploy no PR de staging.
4. Configure `/api/ready` como health check. Ele retorna `200` quando PostgreSQL e Redis respondem e `503` quando algum deles não está disponível. O payload inclui a revisão da imagem, sem expor configurações ou segredos.

### Variáveis do serviço web

Configure no Railway somente no ambiente `staging`:

| Variável | Valor |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `8080` |
| `APP_ORIGIN` | Origem HTTPS do domínio de staging, sem caminho |
| `TRUST_PROXY` | `1`, se o tráfego vier pelo proxy Railway padrão |
| `DATABASE_URL` | Referência privada ao `DATABASE_URL` do serviço PostgreSQL de staging |
| `REDIS_URL` | Referência privada ao `REDIS_URL` do Redis de staging |
| `SESSION_SECRET` | Novo segredo aleatório exclusivo do staging, com pelo menos 32 caracteres |
| `OPENAI_API_KEY` | Chave de API de staging, se o tutor fizer parte da validação funcional |
| `GOOGLE_CLIENT_ID` | Client ID do cliente OAuth exclusivo de staging |
| `GOOGLE_CLIENT_SECRET` | Client Secret do mesmo cliente OAuth, somente no backend |

Configure `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` juntos. No Google Cloud Console, autorize exatamente `${APP_ORIGIN}/api/auth/google/callback` e o domínio de staging. Não reutilize o cliente OAuth de produção.

## Verificação de staging

Depois de cada deploy, registre o resultado junto ao SHA e digest:

1. Confirme que o deployment ficou `SUCCESS`, que `/api/ready` retorna `200` e que a revisão corresponde ao SHA da imagem.
2. Abra a interface HTTPS e confirme que login por senha e entrada Google aparecem, sem erros de cookie ou callback.
3. Use uma conta Google sintética para criar conta, sair e entrar novamente.
4. Com outra identidade sintética que compartilhe e-mail com uma conta local de staging, confirme a senha antes de vincular Google e verifique que as conversas anteriores continuam na mesma conta.
5. Crie uma conversa sintética, atualize a página e confirme que o histórico segue associado à conta. Apague os dados sintéticos após os ensaios.

Não use contas ou conversas reais no staging.

## Ensaio e operação de rollback

O rollback padrão é uma nova implantação do digest anteriormente aprovado, mantendo as variáveis atuais e os mesmos serviços de PostgreSQL e Redis. No serviço web do Railway, defina a imagem pela referência `ghcr.io/...@sha256:...` registrada para o último deploy saudável e faça o deploy. Não altere nem remova o banco ou o volume durante esse procedimento.

O comando Railway “Rollback” restaura também variáveis customizadas da implantação anterior. Use-o somente depois de comparar essas variáveis com a configuração atual; para preservar a configuração corrente, implante diretamente o digest anterior.

Antes do primeiro deploy em produção:

1. Tenha pelo menos duas implantações de staging concluídas e registre ambas as referências OCI por digest.
2. Mantenha uma conversa sintética criada antes da segunda implantação.
3. Reimplante o digest anterior e confirme `/api/ready`, login Google e por senha, além da conversa sintética.
4. Registre os IDs e resultados das implantações e confirme que o serviço voltou ao digest escolhido.

Migrações são aditivas e o rollback do app nunca reverte ou apaga dados. Se uma mudança futura remover ou renomear estrutura, não implante código incompatível com o schema existente antes de documentar e ensaiar uma estratégia de migração de duas fases. Restaurar backup é um procedimento separado e exige validar primeiro em uma cópia isolada.

## Promoção para produção

Produção fica fora desta primeira implantação. Depois do aceite do staging, abra PR de release para `master`, exija CI e aprovação, confirme igualdade da árvore de arquivos entre o commit candidato de `develop` e o merge de release, e implante em produção o mesmo digest validado em staging. Configure variáveis, OAuth, PostgreSQL e Redis próprios de produção. Após health check e smoke checks aprovados, marque o commit de `master` com `vX.Y.Z` e gere as notas de release.
