# Histórico de decisões

Use uma entrada curta para cada decisão que afete o projeto. Ordene por data e vincule decisões substituídas às entradas que as sucederam.

## 2027-01-02 — Versionar a documentação de arquitetura e o histórico de decisões

- **Status:** aceita.
- **Contexto:** registrar as escolhas do projeto desde o planejamento até a publicação e manter a arquitetura atualizada.
- **Decisão:** usar o [system design em Markdown](system-design.md) como referência versionada e este histórico para registrar o motivo das escolhas. Atualizar os documentos afetados no mesmo PR da mudança.
- **Alternativas avaliadas:** manter a arquitetura apenas no PDF ou deixar decisões apenas nos PRs. O Markdown facilita revisão por diff e o histórico reúne referências para recuperar o contexto.
- **Consequências:** a revisão inclui a documentação. Os PDFs refletem a fonte versionada quando exportados. O OpenSpec continua detalhando requisitos e critérios de aceite de cada mudança.
- **Referências:** [AGENTS.md](../AGENTS.md), [fluxo do projeto](fluxo-do-projeto.md).

## 2027-01-02 — Separar implementação e revisão de PR

- **Status:** aceita.
- **Contexto:** incorporar uma leitura independente ao fluxo de PR sem depender da cópia manual de links entre sessões.
- **Decisão:** a sessão principal planeja, implementa e abre o PR. Quando disponível, ela encaminha link, SHA e critérios de aceite à sessão de revisão indicada. A revisão ocorre em modo de leitura.
- **Motivo e alternativas avaliadas:** manter sessões distintas dá ao revisor um contexto próprio. Quando o encaminhamento estiver indisponível, use a revisão pelo GitHub, se configurada, ou uma revisão manual.
- **Consequências:** a sessão principal trata os achados e registra no PR o SHA revisado e o resultado. O encaminhamento faz parte do trabalho da sessão de implementação e depende de acesso ao chat de revisão.
- **Referências:** [AGENTS.md](../AGENTS.md#branches-cicd-e-releases), [fluxo do projeto](fluxo-do-projeto.md#3-validar-e-revisar-o-pr).

## Modelo para novas entradas

```markdown
## AAAA-MM-DD — Título da decisão

- **Status:** proposta, aceita ou substituída.
- **Contexto:**
- **Decisão:**
- **Motivo e alternativas avaliadas:**
- **Consequências:**
- **Referências:** issue, PR, OpenSpec, release ou decisão relacionada.
```
