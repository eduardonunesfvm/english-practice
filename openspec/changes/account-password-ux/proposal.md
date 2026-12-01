## Why

O cadastro atual exige uma senha de pelo menos 12 caracteres e um caractere especial, o que cria atrito desnecessário para o público inicial. Além disso, a pessoa não consegue revelar a senha digitada e o aviso de confirmação permanece vermelho mesmo quando as senhas coincidem, tornando o estado do formulário pouco claro.

## What Changes

- Reduzir o mínimo para 8 caracteres e remover a exigência de caractere especial, mantendo a exigência de ao menos uma letra maiúscula e o máximo de 128 caracteres.
- Aplicar a mesma política de senha na validação do cadastro no frontend e no backend.
- Adicionar controles acessíveis para mostrar ou ocultar o conteúdo digitado nos campos de senha e confirmação.
- Atualizar a confirmação dinamicamente: exibir “As senhas coincidem.” em verde quando os valores forem iguais e uma mensagem de divergência em vermelho quando forem diferentes.
- Atualizar a documentação do projeto para refletir os requisitos atuais de senha.

## Capabilities

### New Capabilities
- `account-registration`: Requisitos e feedback da senha durante a criação de conta.

### Modified Capabilities

## Impact

- Frontend: `src/App.tsx`, `src/domain/passwordPolicy.ts`, `src/services/authClient.ts` e `src/styles.css`.
- Backend: `server/auth.ts`, que compartilha a política de senha para validar cadastro e credenciais.
- Documentação: `README.md`.
- Não requer mudanças no formato das contas, no banco de dados, nas sessões nem em dependências de runtime.
