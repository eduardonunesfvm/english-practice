# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Frontend React, TypeScript e Vite. API Node.js/Express com PostgreSQL para contas, Redis para sessões e limites de uso, e tutor por meio de adaptador de provedor.

## Users

Falantes de português que estão praticando inglês, especialmente quem quer praticar uma estrutura gramatical específica em conversas.

## Product Purpose

Ajudar pessoas a praticar inglês por conversas curtas guiadas por um tópico gramatical escolhido, com feedback claro em pt-BR.

## Positioning

O tutor faz uma pergunta por vez, mantém a conversa em inglês e oferece correções concisas em português brasileiro. Distingue erro gramatical de uma frase correta que apenas poderia soar mais natural.

## Operating Context

O MVP inclui cadastro e login individuais, conversa por texto e síntese ao encerrar. A pessoa usa uma conta comum de e-mail e senha; não há organizações ou tenants. O PostgreSQL guarda os dados mínimos da conta. O Redis mantém sessão autenticada e rate limits compartilhados. O modelo é GPT-6 Luna pela API OpenAI, cujo custo fica com quem opera o deployment.

## Capabilities and Constraints

- O MVP é por texto; voz fica para uma fase futura.
- O catálogo oferece 28 conceitos gramaticais de níveis variados; a pessoa escolhe separadamente o conceito e um nível CEFR de A1 a C2.
- A API do projeto chama GPT-6 Luna pela Responses API; o SDK do provedor só existe no servidor.
- A chave OPENAI_API_KEY é segredo do backend. Quem pratica não precisa ter uma chave própria.
- Contas individuais usam senha de 12 a 128 caracteres, com ao menos uma letra maiúscula e um caractere especial; a senha é armazenada como hash Argon2id.
- Sessões autenticadas usam cookie HttpOnly, SameSite=Lax, Secure em produção e Redis com duração máxima de sete dias.
- As rotas de tutoria exigem uma sessão autenticada.
- O PostgreSQL armazena identificador, e-mail normalizado, hash da senha e data de criação; o histórico da conversa não é persistido.
- Redis armazena sessão e rate limits por IP e por conta. Limites locais: cadastro 5 por hora por IP; login 10 por 15 minutos por IP; tutoria 25 por 15 minutos por IP e por conta.
- Mensagens permanecem na memória do navegador e são enviadas ao servidor e à OpenAI para responder. A aplicação não grava o histórico em banco ou em logs; aplica-se a política de dados do provedor.
- A chamada OpenAI usa store: false, saída JSON estruturada e limites de tokens.
- Ainda não existem confirmação de e-mail, recuperação de senha ou exclusão de conta.
- Os limites atuais reduzem uso acidental, mas não são teto de gastos nem bloqueio contra abuso distribuído.
- O nome do produto e a licença open source ainda não foram decididos.

## Accessibility

A interface web deve funcionar com teclado, adaptar-se a telas estreitas e respeitar a preferência por movimento reduzido.
