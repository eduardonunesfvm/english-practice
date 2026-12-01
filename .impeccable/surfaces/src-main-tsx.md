---
version: 1
slug: "src-main-tsx"
primary_target: "src/main.tsx"
related_targets: []
---

# Tela de prática

**Escopo:** primeira tela e estados da conversa por texto; modo Operate. A pessoa configura a sessão, conversa, recebe correções e encerra para ver uma síntese. A marca e o nome do produto continuam em aberto.

## Direction contract

**THESIS:** A prática começa em uma conversa leve e guiada, sem esconder o conceito gramatical escolhido dentro de um chat genérico.

**OWN-WORLD:** A direção Clube de Conversação usa verde profundo no shell, menta para seleção, amarelo para o turno ativo e fundo marfim. Tipografia de interface simples mantém controles comuns. Um marcador circular acompanha quem está com a vez; não há avatares, ranking ou sinais de encontro com uma pessoa real.

**STORY:** A pessoa escolhe tópico e nível; o serviço do projeto usa sua chave OpenAI de backend, sem exigir chave de quem pratica. Conversas, correções, sínteses e traduções ficam salvas na conta até serem apagadas. O tutor pergunta em inglês, corrige com concisão em pt-BR e classifica desvios na mesma chamada; após dois desvios seguidos, pausa aquela prática. Traduções de mensagens e trechos elegíveis ficam junto ao chat.

**FIRST VIEWPORT:** Em telas largas, uma rail estreita fica à esquerda, seguida pelo histórico de conversas, pela área central e pelo painel de tema e nível. O estado inicial explica a próxima ação sem fabricar histórico. Em telas estreitas, o painel de configuração e objetivo antecede a conversa; o histórico abre em um drawer acessível, sem rolagem horizontal.

**FORM:** Clube de Conversação, escolhido como Impeccable’s Pick, posição 1 na lista de sete direções fundamentadas. Referência do sorteio: `seed:b7e221ba693f03a3`.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
