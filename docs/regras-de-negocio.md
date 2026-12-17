# Regras de negócio

## Estados do produto

Estados iniciais propostos: `rascunho`, `submetido`, `em_revisao`, `publicado`, `reservado` (se aplicável), `suspenso` e `vendido`. As transições permitidas devem ser controladas pelo backend e registadas com ator e data.

## Regra obrigatória para concluir uma venda

A VENDE **não pode marcar um produto como vendido apenas porque alguém demonstrou interesse**, iniciou conversa, enviou proposta ou aceitou verbalmente as condições.

Uma venda só pode ser concluída quando, para a negociação correspondente:

1. O pagamento acordado foi confirmado.
2. A entrega foi confirmada de acordo com as condições acordadas.
3. As duas confirmações foram registadas e associadas ao produto e à negociação.

Até ambas as confirmações existirem, a venda permanece em acompanhamento. A interface administrativa deve indicar claramente qual confirmação está pendente. Uma falha, cancelamento ou disputa exige tratamento operacional e não deve produzir conclusão automática.

## Negociação

- Interesse não garante reserva nem venda.
- Propostas e condições acordadas devem manter histórico.
- Uma negociação deve estar ligada a um produto e aos participantes relevantes.
- Alterações de condições depois do acordo exigem novo registo e confirmação das partes conforme o processo definido.

## Pagamentos e comissão

- Registar montante, moeda, comissão prevista, montante líquido do proprietário, método e referência.
- Não registar pagamento como confirmado sem validação segundo o método escolhido.
- O pagamento ao proprietário deve respeitar a política e o momento acordados.
- Valores, taxas e regras finais dependem de decisão comercial e integração do provedor.

## Entrega

- Registar método, condições, responsável e evidência/confirmador conforme o processo acordado.
- A entrega só está confirmada quando o evento definido pela operação for registado.
- Pagamento confirmado sem entrega confirmada não conclui a venda; o mesmo vale para entrega sem pagamento confirmado.

## Auditoria e permissões

- Ações administrativas relevantes devem guardar utilizador, data, entidade e alteração.
- Apenas perfis autorizados podem alterar estados operacionais, confirmar pagamentos ou entregas.
- A UI não substitui validações no backend.

## Contas e acesso

- É necessário iniciar sessão para entregar produtos à VENDE ou demonstrar interesse.
- A conta de cliente exige nome, telefone, email e palavra-passe.
- O telefone e o email devem ser únicos por conta; o login aceita qualquer um deles.
- A sessão permanece ativa por até 30 dias neste dispositivo, salvo saída da conta, recuperação da palavra-passe ou expiração.
- O painel exige uma conta com papel de administrador; uma conta de cliente não pode entrar no painel nem ganhar permissões administrativas através do registo público.
- O perfil apresenta os dados da conta e todos os produtos do proprietário com os respetivos estados.
- A recuperação não revela se telefone/email existem. O link local de recuperação é mostrado apenas no terminal; envio por SMS/email requer integração externa.
