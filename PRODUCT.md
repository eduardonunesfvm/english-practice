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

O tutor mantém a conversa em inglês e oferece correções concisas em português brasileiro. Pode reagir sem pergunta em alguns turnos, mas deixa um convite contextual para a pessoa continuar; respostas curtas recebem uma retomada fácil e despedidas explícitas são respeitadas. Quando fizer uma pergunta de continuidade, usa no máximo uma e a ancora no histórico. O conceito gramatical guia a sessão sem transformar cada resposta em um exercício. Distingue erro gramatical de uma frase correta que apenas poderia soar mais natural.

## Operating Context

O MVP inclui cadastro e login individuais por e-mail e senha ou conta Google, conversa por texto, histórico persistente, tradução contextual, filtro de escopo e síntese. Não há organizações ou tenants. O PostgreSQL guarda a conta e as conversas; o Redis mantém sessão autenticada e rate limits compartilhados. O modelo é GPT-6 Luna pela API OpenAI, cujo custo fica com quem opera o deployment.

## Capabilities and Constraints

- O MVP é por texto; voz fica para uma fase futura.
- O catálogo oferece 28 conceitos gramaticais de níveis variados; a pessoa escolhe separadamente o conceito e um nível CEFR de A1 a C2.
- A API do projeto chama GPT-6 Luna pela Responses API; o SDK do provedor só existe no servidor.
- A chave OPENAI_API_KEY é segredo do backend. Quem pratica não precisa ter uma chave própria.
- Contas individuais podem usar senha de 8 a 128 caracteres, com ao menos uma letra maiúscula e sem exigência de caractere especial; a senha é armazenada como hash Argon2id.
- Contas Google usam o identificador estável `sub`; contas criadas por esse meio não precisam de senha local. Vincular Google a uma conta de senha com o mesmo e-mail exige confirmar essa senha. A API guarda Client ID e Client Secret somente no backend e não persiste tokens OAuth.
- Sessões autenticadas usam cookie HttpOnly, SameSite=Lax, Secure em produção e Redis com duração máxima de sete dias.
- As rotas de tutoria exigem uma sessão autenticada.
- O PostgreSQL armazena dados da conta e conversas vinculadas à conta: tema, nível, título, mensagens estruturadas, estado de escopo, síntese e traduções. A exclusão da conversa remove dados dependentes em cascata.
- Redis armazena sessão e rate limits por IP e por conta. Limites locais: cadastro 5 por hora por IP; login 10 por 15 minutos por IP; início de conversa, tutoria, síntese e tradução 25 por 15 minutos por IP e por conta, compartilhados entre chats.
- O navegador envia IDs de conversa e turnos novos; o servidor carrega o histórico canônico do PostgreSQL. Mensagens são enviadas à OpenAI apenas para a resposta, síntese ou tradução solicitada. Nada do conteúdo das conversas é escrito nos logs da aplicação; aplicam-se as políticas de dados do provedor.
- A chamada OpenAI usa `store: false`, saída JSON estruturada e limites de tokens. `store: false` não significa ausência de retenção de monitoramento do provedor.
- O classificador de escopo participa da mesma chamada do tutor. Após dois desvios consecutivos, a conversa é pausada; cada um dos dois primeiros desvios ainda pode gerar custo. Abrir uma conversa nova não redefine rate limits e não existe teto global exato de gastos na aplicação.
- Traduções são sob demanda, pt-BR, vinculadas a mensagens elegíveis da conversa. Seleções têm até 500 caracteres; texto externo ao histórico é rejeitado e traduções idênticas são reutilizadas.
- Ainda não existem confirmação de e-mail, recuperação de senha ou exclusão de conta.
- Os limites atuais reduzem uso acidental, mas não são teto de gastos nem bloqueio contra abuso distribuído.
- O nome do produto e a licença open source ainda não foram decididos.

## Accessibility

A interface web deve funcionar com teclado, adaptar-se a telas estreitas e respeitar a preferência por movimento reduzido.
