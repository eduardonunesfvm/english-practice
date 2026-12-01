## Context

Veja a motivação em `proposal.md` e o contrato observável em `specs/account-registration/spec.md`. A política está centralizada em `src/domain/passwordPolicy.ts` e é usada tanto pela tela React (`src/App.tsx`) quanto pelo endpoint de autenticação (`server/auth.ts`). A mensagem de erro de reserva em `src/services/authClient.ts` ainda repete os requisitos antigos. O README também documenta a regra antiga. O estado de coincidência é calculado durante a renderização, mas a regra CSS vermelha aparece depois da regra verde e a sobrepõe.

## Goals / Non-Goals

**Goals:**
- Manter uma única fonte para limites e critérios da senha, refletida na validação e nas mensagens apresentadas.
- Tornar a confirmação e a visibilidade dos campos compreensíveis sem interromper a digitação.
- Preservar autenticação, armazenamento Argon2id e formato das requisições atuais.
- Manter o README coerente com a política de cadastro implantada.

**Non-Goals:**
- Alterar hashing, sessões, banco de dados, recuperação de senha ou regras de login além da mudança do limite compartilhado.
- Adicionar dependências ou novos endpoints.

## Decisions

- **Atualizar a política compartilhada:** definir mínimo de 8, manter máximo de 128 e a regra de uma letra maiúscula, removendo a regra de caractere especial da lista de requisitos e de `meetsPasswordRequirements`. A alternativa de manter critérios separados no cliente e no servidor foi descartada porque permite divergência; `server/auth.ts` já importa o helper compartilhado. O limite também é aplicado na validação de formato das credenciais de login, então o novo mínimo será aceito pelo formulário e pelo parser, enquanto a verificação da senha continuará ocorrendo normalmente.
- **Alinhar todos os textos da política:** atualizar a mensagem de erro central e o fallback de erro em `src/services/authClient.ts`; atualizar os atributos HTML `minLength` que usam a constante. Isso evita que a interface ou uma falha genérica do servidor continue pedindo 12 caracteres ou símbolo especial.
- **Controles independentes para os campos de cadastro:** manter estados booleanos separados para senha e confirmação, alternar o `type` de cada input entre `password` e `text` e usar botões `type="button"` com rótulos acessíveis dinâmicos “Mostrar senha”/“Ocultar senha”. A alternativa de um único estado foi descartada porque revelar um campo não deve revelar o outro. Alternar o tipo preserva o valor digitado e não envia o formulário.
- **Corrigir a cascata do feedback de coincidência:** manter a comparação derivada dos valores atuais e mostrar o aviso somente quando a confirmação não estiver vazia. Colocar a regra verde de sucesso após a regra vermelha base (ou dar-lhe especificidade equivalente e ordem posterior), para que o estado coincidente apareça verde. Usar exatamente “As senhas coincidem.” no estado de sucesso e uma mensagem explícita de divergência no estado vermelho.
- **Sem migração:** os hashes Argon2id e os registros existentes não precisam de alteração. Os limites passam a valer na versão de frontend e backend implantada em conjunto.
- **Sincronizar o README:** atualizar a descrição da autenticação para dizer que o cadastro exige 8 a 128 caracteres e uma letra maiúscula, sem exigir caractere especial. A alternativa de deixar a documentação para depois foi descartada porque apresentaria uma regra que já não existe.

## Risks / Trade-offs

- [Cliente e servidor podem divergir em um texto ou critério] → centralizar a política e atualizar também a mensagem de fallback do cliente.
- [Revelar a senha pode expô-la visualmente a quem estiver próximo] → manter o valor oculto por padrão e limitar a exibição ao campo cujo controle foi acionado; permitir ocultá-lo novamente sem apagar o texto.
- [Reduzir o mínimo pode facilitar senhas menos fortes] → manter a exigência de uma letra maiúscula e o hashing Argon2id já utilizado, sem reintroduzir a regra de caractere especial solicitada para remoção.

## Migration Plan

Não há migração de banco nem atualização dos hashes existentes. Publicar frontend e backend juntos para manter mensagens e validação alinhadas. Se houver regressão no cadastro, reverter o commit da mudança; a reversão não exige restaurar dados.
