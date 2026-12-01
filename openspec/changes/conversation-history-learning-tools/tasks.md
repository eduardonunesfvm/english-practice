## 1. Banco e API de conversas

- [x] 1.1 Criar migração PostgreSQL aditiva para conversas, mensagens estruturadas e traduções com propriedade por conta, ordem, índices e exclusão em cascata; verificar a migração em banco local e revisar as chaves estrangeiras.
- [x] 1.2 Implementar persistência e rotas autenticadas para criar, listar, abrir, renomear, excluir e resumir conversas; verificar que a lista ordena por atividade e que operações entre contas não retornam conteúdo.
- [x] 1.3 Alterar o cliente/API para usar ID de conversa e mensagens do banco como fonte de verdade, preservando tema, nível, síntese e limite de 31 mensagens/2.000 caracteres; verificar retomada após recarregar e ausência de duplicação em retry.

## 2. Filtro de escopo e proteção de custo

- [x] 2.1 Estender o contrato estruturado do tutor para classificar escopo na mesma chamada e, no primeiro turno da pessoa, propor um título; verificar validação de saída e redirecionamento fixo sem resposta ao assunto externo.
- [x] 2.2 Implementar contador consecutivo por conversa e estado pausado após dois desvios; verificar reinício após turno relevante e rejeição local de novos turnos sem chamada ao provedor quando pausado.
- [x] 2.3 Aplicar os rate limits Redis existentes também às traduções e garantir que chats novos não reiniciem os limites por conta/IP; verificar respostas de limite e confirmar que toda chamada de IA percorre os mesmos limites.

## 3. Interface de histórico e tradução

- [ ] 3.1 Construir a lista lateral de conversas com ação de nova prática, título, tema, nível, atividade, renomeação e exclusão; verificar foco por teclado e abertura/fechamento do painel em viewport móvel.
- [x] 3.2 Integrar carregamento, reabertura, continuação e estado de chat pausado, incluindo aviso claro sobre armazenamento até exclusão; verificar restauração de transcript, correções e síntese após recarregar.
- [ ] 3.3 Criar a tradução sob demanda de mensagem completa ou seleção de até 500 caracteres com resultado contextual em pt-BR e acessível por teclado/toque; verificar que a tradução reaparece ao reabrir e não cria um turno.

## 4. Tradução segura, documentação e entrega

- [x] 4.1 Implementar endpoint/provider de tradução que aceite somente segmento de mensagem elegível, valide proprietário e seleção exata e reutilize resultados idênticos; verificar que texto externo, conta alheia e seleções acima do limite não chegam ao provedor.
- [x] 4.2 Atualizar README e AGENTS.md com persistência, exclusão, envio ao provedor, filtros, limites e ausência de teto global de gastos; verificar que a documentação corresponde ao comportamento e que logs continuam sem conteúdo de conversa.
- [ ] 4.3 Executar `npm run build` e revisar os fluxos manuais de criar, retomar, excluir, desviar de escopo e traduzir em desktop e celular; preparar instruções de migração/rollback e verificar saúde após publicação autorizada.