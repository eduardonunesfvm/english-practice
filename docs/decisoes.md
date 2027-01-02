# Histórico de decisões

Use uma entrada curta para cada decisão que afete o projeto. Ordene por data e vincule decisões substituídas às entradas que as sucederam.

## 2027-01-02 — Versionar a documentação de arquitetura e o histórico de decisões

- **Status:** aceita.
- **Contexto:** registrar as escolhas do projeto desde o planejamento até a publicação e manter a arquitetura atualizada.
- **Decisão:** usar o [system design em Markdown](system-design.md) como referência versionada e este histórico para registrar o motivo das escolhas. Atualizar os documentos afetados no mesmo PR da mudança.
- **Alternativas avaliadas:** manter a arquitetura apenas no PDF ou deixar decisões apenas nos PRs. O Markdown facilita revisão por diff e o histórico reúne referências para recuperar o contexto.
- **Consequências:** a revisão inclui a documentação. Os PDFs refletem a fonte versionada quando exportados. O OpenSpec continua detalhando requisitos e critérios de aceite de cada mudança.
- **Referências:** [AGENTS.md](../AGENTS.md), [fluxo do projeto](fluxo-do-projeto.md).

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
