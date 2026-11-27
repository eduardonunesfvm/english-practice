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

**STORY:** A pessoa escolhe tópico e nível, informa sua própria chave Gemini e inicia a prática. O tutor pergunta em inglês, responde ao que foi escrito, corrige erros relevantes em português brasileiro e mantém uma única pergunta em aberto. Ao encerrar, a pessoa vê uma síntese curta.

**FIRST VIEWPORT:** Em 1440 × 900, uma rail estreita fica à esquerda, seguida pelo painel de configuração; a conversa ocupa o centro e o foco gramatical fica no painel direito. O estado inicial é vazio de forma honesta, identifica o Past Perfect e oferece “Começar prática” no centro; a ação fica indisponível até a chave ser preenchida. Em telas estreitas, configuração e objetivo antecedem a conversa sem rolagem horizontal.

**FORM:** Clube de Conversação, escolhido como Impeccable’s Pick, posição 1 na lista de sete direções fundamentadas. Referência do sorteio: `seed:b7e221ba693f03a3`.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
