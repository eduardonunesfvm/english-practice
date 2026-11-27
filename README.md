# Prática de inglês por conversa

> O projeto será desenvolvido em um repositório público. O nome do produto está em aberto; `english-practice` é um slug descritivo provisório, sem valor de marca.

O projeto pretende ser um site open source para praticar inglês em conversas guiadas por um conceito gramatical, como *Past Perfect*. A pessoa escolhe o tema e o nível, conversa com um tutor de IA em inglês e recebe correções claras com explicações em português.

## Estado atual

Este repositório contém apenas a documentação inicial e o Git local. A aplicação ainda não foi implementada. O MVP planejado começa com conversa por texto; voz fica para uma fase posterior.

## O que queremos construir

O objetivo é transformar um assunto gramatical em prática conversacional. Em vez de apresentar somente regras e exercícios de completar lacunas, o tutor mantém uma conversa curta que dá à pessoa oportunidades reais de usar a estrutura escolhida.

### MVP planejado

- Escolher um tópico de gramática, por exemplo *Past Perfect*.
- Escolher o nível de inglês da conversa.
- Conversar por texto, com uma pergunta do tutor por vez.
- Receber correções quando houver um erro relevante, com explicação breve em português.
- Ver uma síntese do que praticou ao encerrar a sessão.

O tutor deve manter a conversa fluindo, distinguir erro gramatical de uma alternativa apenas mais natural e priorizar o conceito selecionado. As correções não devem transformar cada resposta em uma aula longa.

### Exemplo ilustrativo

**Tutor:** By the time you got to the station, what had happened?

**Estudante:** The train left already.

**Tutor:** More naturally: “The train had already left.” Use the Past Perfect for the earlier event. What had you done before leaving home?

Esse exemplo ilustra o formato planejado; não é uma conversa real nem uma funcionalidade já implementada.

## Arquitetura planejada

O primeiro corte será um frontend estático em React, TypeScript e Vite, sem login, banco de dados ou backend próprio. A integração com o Gemini ficará isolada atrás de um adaptador para que a interface e as regras de tutoria não dependam diretamente do SDK do provedor.

```mermaid
flowchart LR
  U[Estudante] --> UI[Frontend React]
  UI --> C[Configuração: tema e nível]
  C --> T[Motor de tutoria e montagem de instruções]
  T --> G[Gemini API]
  T --> S[Estado da sessão no navegador]
  S --> UI
```

Responsabilidades previstas:

- **Interface:** seleção do tema e nível, conversa, correções e resumo.
- **Catálogo didático:** tópicos gramaticais e instruções específicas para cada tópico.
- **Motor de tutoria:** contexto da sessão, instruções por turno e validação da resposta do modelo.
- **Adaptador Gemini:** chamadas ao modelo e conversão da resposta para o formato usado pela interface.
- **Estado da sessão:** mensagens mantidas em memória durante a prática; sem conta ou sincronização no MVP.

### Uso da chave Gemini

O modelo inicial é *bring your own key* (BYOK): cada pessoa fornece sua própria chave do Gemini e usa sua própria cota. No MVP planejado, a chave fica somente em memória na aba e o navegador chama a API do Gemini diretamente. Ela não deve ser enviada a um servidor do projeto, salva em `localStorage`, colocada em URL ou escrita em logs.

Esse arranjo evita que o projeto mantenha uma chave compartilhada e pague pelo uso de todas as pessoas. Ele não torna a chave secreta contra o código JavaScript executado pela página: o próprio navegador precisa acessá-la para fazer a chamada. O Google recomenda manter chaves de aplicações no servidor; o BYOK direto no navegador é uma escolha de simplicidade e precisa ser explicada com clareza às pessoas usuárias. [Orientação do Google para aplicações Gemini](https://ai.google.dev/gemini-api/docs/aistudio-build-mode)

O histórico também não será persistido por padrão. Se salvamento local for considerado depois, será uma decisão separada e deverá ser opt-in.

### Voz em uma fase futura

A etapa de voz poderá usar a Gemini Live API por WebSocket. Tokens efêmeros podem permitir que o navegador conecte sem receber a chave de longa duração; a emissão do token requer um backend. Para preservar o BYOK, essa etapa precisará definir se haverá um serviço de tokens, um helper auto-hospedado ou outro fluxo aprovado. A solução de voz ainda não faz parte deste repositório. [Gemini Live API](https://ai.google.dev/gemini-api/docs/live-api/get-started-websocket) · [Tokens efêmeros](https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens)

## Escopo e etapas

1. **Preparação:** repositório, documentação e decisões iniciais.
2. **MVP de texto:** frontend, configuração da sessão, tutoria gramatical, BYOK e tratamento de erros.
3. **Qualidade didática:** revisar a qualidade das correções e a continuidade da conversa em diferentes níveis.
4. **Voz:** desenhar captura de áudio, conversação em tempo real, transcrição e autenticação efêmera.

Não estão no primeiro MVP: contas, sincronização entre dispositivos, armazenamento de conversas, pagamento, chave Gemini compartilhada pelo projeto ou conversa por voz.

## Como executar

A aplicação ainda não tem código ou dependências instaladas, então não há comandos de execução disponíveis. As instruções de instalação e desenvolvimento serão adicionadas junto com o scaffold do frontend.

## Contribuições e licença

O repositório está sendo preparado para ser público. A licença open source ainda precisa ser escolhida e adicionada antes de declarar uma licença específica. Até essa decisão, não presuma que o código está licenciado para redistribuição ou uso em outros projetos.

Ao contribuir, preserve a distinção entre funcionalidades implementadas e itens planejados. Não inclua chaves de API, conversas de pessoas usuárias ou dados pessoais em commits.
