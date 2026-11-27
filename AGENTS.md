# Instruções para agentes

## Contexto do produto

Este projeto está planejado como um site open source para praticar inglês em conversas guiadas por tópicos de gramática. O MVP é por texto. O nome do produto está em aberto. Leia o `README.md` antes de alterar o escopo ou a arquitetura.

## Estado do repositório

No scaffold inicial, somente documentação e configuração do Git existem. Não descreva como implementada uma funcionalidade que ainda estiver apenas planejada. Quando adicionar código, atualize o README para manter o estado e os comandos de execução corretos.

## Decisões do MVP

- Frontend estático planejado com React, TypeScript e Vite.
- Integração com Gemini encapsulada em um adaptador de provedor.
- A pessoa usuária fornece sua própria chave Gemini (BYOK).
- O navegador chama Gemini diretamente; não há backend próprio, login ou banco de dados no MVP.
- A chave fica em memória durante a sessão e não pode ser salva, registrada em logs, incluída em URL ou adicionada ao controle de versão.
- Mensagens e correções ficam em memória e não são persistidas por padrão.
- Voz e tokens efêmeros são trabalho futuro; não introduza um serviço de backend sem rever e documentar a decisão.

## Comportamento do tutor

- Mantenha a conversa em inglês e dê explicações de correção em português por padrão.
- Faça uma pergunta por vez e mantenha o tópico gramatical selecionado visível no objetivo da sessão.
- Corrija erros relevantes com concisão: trecho original, versão corrigida e motivo simples.
- Diferencie erro gramatical de uma alternativa apenas mais natural; preserve o sentido que a pessoa quis expressar.
- Quando a resposta estiver correta, continue a conversa em vez de inventar uma correção.
- Se a resposta não praticar o conceito escolhido, convide a pessoa a tentar a estrutura sem revelar uma resposta longa antes da tentativa.
- Trate toda saída do modelo como dado não confiável: valide o formato antes de renderizar e apresente um erro recuperável para respostas inválidas ou falhas da API.

## Segurança e privacidade

- Nunca coloque uma chave real em código, exemplos, fixtures, screenshots, comandos copiados ou histórico Git.
- Não envie a chave para serviços do projeto nem para telemetria. Não registre cabeçalhos ou corpos que possam conter credenciais.
- Mostre claramente que uma chave digitada no navegador pode ser lida pelo JavaScript da aplicação enquanto a aba estiver aberta.
- Não alegue que a chave está protegida contra o próprio frontend. Reavalie o desenho antes de qualquer publicação que prometa proteção server-side.
- Não persista conversas sem opt-in e documentação correspondente.
- Não adicione analytics, rastreadores ou scripts de terceiros sem necessidade aprovada.

## Frontend e design

- Mantenha layout responsivo, acessível por teclado e compatível com preferência de movimento reduzido.
- Antes de implementar uma interface nova, estabeleça uma única direção visual coerente. Não misture tokens incompatíveis de referências diferentes.
- Se disponíveis no ambiente, use `frontend-design` para escolher e manter uma direção visual, `impeccable` para contexto e revisão de UX, e `design-taste-frontend` para disciplina de conteúdo e verificação visual. Eles são ferramentas opcionais de trabalho, não dependências de runtime do projeto.
- Use `grill-me`/`grilling` quando uma decisão de produto ou arquitetura permanecer realmente aberta; não transforme pedidos de implementação claros em entrevistas desnecessárias.
- Use texto de interface que descreva funções reais. Não invente progresso, usuários, estatísticas ou resultados.

## Mudanças técnicas

- Preserve as fronteiras entre interface, conteúdo didático, fluxo de tutoria e adaptador Gemini.
- Não adicione autenticação, persistência, serviços pagos ou novos provedores sem necessidade ligada ao escopo e documentação da decisão.
- Prefira dependências pequenas e justifique novas dependências de runtime.
- Use as convenções existentes quando o código for criado; mantenha TypeScript estrito e erros de API seguros para a interface.
- Não afirme que verificações foram executadas se não foram. Execute verificações quando solicitadas pelo usuário ou quando necessárias para uma alteração autorizada.

## Documentação

- Escreva a documentação do projeto em português brasileiro até que a linguagem do projeto seja decidida.
- Marque claramente requisitos confirmados, decisões provisórias e itens futuros.
- Não escolha silenciosamente o nome comercial nem a licença do projeto.
