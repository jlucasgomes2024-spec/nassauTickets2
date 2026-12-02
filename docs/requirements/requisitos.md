# Requisitos do nassauTickets

## Requisitos funcionais

- RF01: permitir emissão anônima de senha SP, SE ou SG pelo totem.
- RF02: gerar código YYMMDD-PPSQQ com sequência diária por tipo.
- RF03: organizar chamadas pela regra SP, SE e SG, repetindo o ciclo e pulando filas vazias.
- RF04: permitir ao atendente chamar, repetir chamada, iniciar e finalizar atendimento.
- RF05: marcar como não compareceu após duas chamadas sem comparecimento.
- RF06: exibir as cinco últimas chamadas no painel, sem antecipar a próxima senha.
- RF07: autenticar atendentes e gestores.
- RF08: disponibilizar relatórios diário/mensal, detalhamento e auditoria ao gestor.
- RF09: descartar senhas ainda aguardando ao encerrar o expediente.
- RF10: registrar eventos relevantes com data/hora, atendente, guichê e senha.

## Requisitos não funcionais

- RNF01 Segurança: senhas armazenadas com hash; autenticação JWT; validação de entrada; limitação de tentativas de login.
- RNF02 Disponibilidade: informar indisponibilidade da API e não apresentar dados antigos como atuais sem indicação.
- RNF03 Desempenho: paginação para relatórios extensos e índices nas colunas de busca.
- RNF04 Concorrência: selecionar a próxima senha dentro de transação com bloqueio no banco.
- RNF05 LGPD: coletar somente dados necessários; acesso restrito; definir política de retenção; não inserir dados clínicos no sistema de filas.
- RNF06 Acessibilidade: contraste adequado, foco visível, navegação por teclado, rótulos e mensagens compreensíveis.
- RNF07 Auditoria: registrar ações administrativas e etapas de atendimento.

## Regras de negócio

1. SP tem prioridade mais alta; SE é chamada após SP; SG tem prioridade mais baixa.
2. O ciclo é SP → SE → SG e reinicia, respeitando filas vazias.
3. Qualquer guichê pode atender qualquer tipo de senha.
4. Após duas chamadas sem comparecimento, a senha pode ser marcada como NAO_COMPARECEU.
5. Expediente: 07h às 17h. Atendimento já iniciado deve ser finalizado; novas chamadas e emissões são encerradas às 17h.
6. Ao final do expediente, senhas ainda aguardando devem ser descartadas.
7. A meta aproximada de 5% de não atendimento é indicador de acompanhamento, não motivo para abandono automático.

## Pontos para validação do grupo

- Definir se a prioridade do ciclo deve ser estritamente alternada ou se, na ausência de um tipo, o sistema avança para o próximo disponível.
- Definir política de retenção e anonimização dos registros.
- Definir tratamento de falha de energia/rede e retomada de atendimentos.
- Testar com múltiplos atendentes solicitando senha simultaneamente.
