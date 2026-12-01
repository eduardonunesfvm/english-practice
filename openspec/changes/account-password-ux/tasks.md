## 1. Política de senha compartilhada

- [x] 1.1 Atualizar a política comum para aceitar 8 a 128 caracteres e exigir uma letra maiúscula, removendo a regra de caractere especial; verificar que senhas sem símbolo, mas dentro dos demais critérios, atendem à validação compartilhada.
- [x] 1.2 Atualizar a mensagem de erro central, o fallback em `src/services/authClient.ts` e os limites HTML do formulário; verificar que nenhum aviso de cadastro continua exigindo 12 caracteres ou símbolo especial.
- [x] 1.3 Atualizar a seção de autenticação no `README.md`; verificar que a documentação descreve os mesmos limites e critérios do formulário e do servidor.

## 2. Formulário de cadastro

- [x] 2.1 Adicionar botões acessíveis e independentes para mostrar ou ocultar senha e confirmação; verificar que cada botão só revela seu próprio campo e que o conteúdo digitado permanece intacto.
- [x] 2.2 Corrigir o estado dinâmico da confirmação e a cascata CSS; verificar visualmente que “As senhas coincidem.” fica verde e que valores diferentes ficam vermelhos, inclusive depois de editar a senha original.

## 3. Integração

- [x] 3.1 Verificar o fluxo completo de cadastro com senha válida sem caractere especial e revisar os estados de campos visíveis, ocultos, coincidentes e divergentes; confirmar que a compilação de produção continua bem-sucedida.
