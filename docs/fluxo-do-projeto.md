# Fluxo do projeto

O fluxo vale para features e correções planejadas. O [AGENTS.md](../AGENTS.md) reúne as regras do repositório e o [runbook do Railway](railway-deploy-rollback.md) detalha deploy e rollback.

```mermaid
flowchart TD
  A[Ideia ou problema] --> B[Planejamento e critérios de aceite]
  B --> C[Branch a partir de develop]
  C --> D[Implementação e validação local]
  D --> E[PR para develop, CI e revisão]
  E --> F[Squash merge em develop]
  F --> G[Deploy automático em staging]
  G --> H{Homologação aprovada?}
  H -- Correções necessárias --> C
  H -- Sim --> I[PR de release para master]
  I --> J[CI, revisão e merge commit]
  J --> K[Promover o digest de staging em produção]
  K --> L[Verificar produção e registrar versão]
```

## 1. Planejar

Registre o problema, para quem ele importa, o comportamento esperado e os critérios de aceite. Escreva critérios observáveis que possam ser repetidos na homologação. Inclua o caminho principal e as falhas relevantes. Defina o que fica fora da entrega.

Quando a mudança alterar comportamento ou arquitetura de forma relevante, use o OpenSpec em `openspec/changes/` para registrar proposta, requisitos, decisões de design e tarefas. Considere, conforme o escopo, efeitos na API, nas permissões, nos dados, nas migrações, na acessibilidade e no rollback.

**Avance quando** o comportamento esperado e a forma de verificá-lo estiverem claros.

## 2. Implementar

Crie `feature/<nome>` ou `fix/<nome>` a partir do `develop` atualizado. Mantenha o PR focado em uma mudança e use Conventional Commits em inglês, como `feat(auth): add email verification`. Registre as decisões no [histórico](decisoes.md), revise o [system design](system-design.md) e atualize os documentos afetados no mesmo PR.

Use o README para preparar o ambiente local. O caminho usual é instalar com `npm ci`, subir PostgreSQL e Redis com `docker compose up -d` e iniciar a aplicação com `npm run dev`. Use credenciais e dados de desenvolvimento.

**Avance quando** a implementação cobrir os critérios de aceite e a validação local estiver registrada.

## 3. Validar e revisar o PR

Antes de abrir o PR, rode `npm run lint` e `npm run build` para mudanças de código. O build inclui a compilação TypeScript. Quando a pessoa usuária solicitar testes, registre os cenários cobertos, os comandos executados e os resultados. Separe verificações feitas das que ainda precisam ser cobertas em staging.

Abra um PR para `develop` com objetivo, escopo, critérios de aceite, validações realizadas e instruções de homologação. O CI roda build e lint, scan de segredos com Gitleaks, revisão de dependências e validação do container. Encaminhe o link, o SHA e os critérios de aceite à sessão de revisão. Ela analisa o diff em modo de leitura. A sessão de implementação trata os achados, solicita nova revisão se houver mudanças relevantes e registra no PR o SHA revisado e o resultado.

**Avance quando** os checks obrigatórios estiverem verdes no SHA atual e os achados da revisão estiverem resolvidos. Use **Squash and merge** e exclua a branch de trabalho após o merge.

## 4. Homologar em staging

O merge em `develop` constrói a imagem no GitHub Actions, publica no GHCR e implanta em staging pelo digest. O workflow verifica `/api/ready` e guarda o SHA, o digest e o ID do deployment. Isso comprova a prontidão da revisão implantada. A homologação comprova o comportamento esperado.

Com dados sintéticos, valide os critérios de aceite. Como regressão, confira os fluxos afetados, como cadastro, login por senha ou Google, vinculação de conta, histórico e resposta do tutor. Registre o SHA, digest, cenários, resultados e decisão de aprovação no PR ou no registro de homologação. Se houver falha, abra uma correção a partir de `develop` e homologue o novo candidato.

**Avance quando** os critérios de aceite passarem na revisão que será publicada e a aprovação de homologação estiver registrada.

## 5. Publicar e verificar produção

Abra um PR de release de `develop` para `master`. Referencie o SHA candidato, o run de staging, o digest aprovado e a evidência de homologação. Se o SHA mudar durante a revisão, valide e homologue a nova revisão. Com os checks e a revisão aprovados, integre com **Create a merge commit**.

A promoção automática para produção está pendente devido à recusa de autorização da Railway. Enquanto isso, aplique diretamente no Railway o mesmo digest homologado e registre o deployment. Confira `/api/ready` e a revisão. Faça uma verificação rápida dos fluxos afetados, então tagueie o commit de `master` como `vX.Y.Z` e registre os digests atual e anterior.

Se for preciso voltar, reaplique o digest anterior saudável e verifique a revisão que voltou a responder. O procedimento foi ensaiado em staging. Em produção, o rollback de aplicação continua manual e deve considerar a compatibilidade com o schema já implantado. Para hotfixes, siga o fluxo de exceção documentado no [AGENTS.md](../AGENTS.md#branches-cicd-e-releases).

## Registro mínimo da entrega

| Etapa | Evidência |
| --- | --- |
| Planejamento | Problema, escopo e critérios de aceite |
| PR para develop | SHA revisado, validação local e checks do CI |
| Homologação | Cenários, resultados, aprovação, SHA, digest e deployment de staging |
| Release | PR para master, tag, digest implantado, deployment de produção e digest para rollback |
