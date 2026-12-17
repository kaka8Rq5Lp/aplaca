# Plano de desenvolvimento VENDE

## Objetivo

Chegar a um piloto funcional para Angola, com uma app mobile para clientes e um painel separado para a equipa VENDE. Cada etapa deve deixar um fluxo utilizável, não apenas ecrãs desenhados.

## Estado atual

A base local já tem registo e login de cliente, login admin, sessão persistente, perfil com produtos do proprietário, publicação de produto sem fotografia, feed simples e painel de operações. Os dados ficam num ficheiro JSON local; a recuperação de palavra-passe imprime uma ligação no terminal. O painel acompanha pagamentos e entregas e bloqueia a conclusão da venda enquanto faltar uma confirmação.

Ainda não há app nativa empacotada, envio de fotos, serviço de email/SMS, base de dados de produção nem integração de pagamento.

## Etapas e critérios de conclusão

### 1. Fundação e acesso

- Organizar a app mobile e o painel administrativo como aplicações com deploy independente.
- Definir ambientes local, teste e produção.
- Migrar utilizadores e sessões para persistência de servidor adequada, com controlo de permissões e expiração/revogação de sessões.
- Ligar recuperação por email ou SMS e permitir ao utilizador atualizar o perfil.
- Criar procedimento seguro de criação e recuperação de administradores.

**Concluída quando:** clientes e equipa conseguem criar sessão, recuperar acesso e consultar apenas as ações permitidas às suas contas.

### 2. Publicação e receção de produtos — próxima etapa

- Fotografar ou selecionar imagens no telemóvel e enviar para armazenamento.
- Pedir título, descrição, preço, categoria e localização.
- Mostrar pré-visualização antes de submeter.
- Registar o proprietário autenticado e mostrar no perfil os produtos entregues e respetivo estado.
- No painel, rever produto, pedir correções, aprovar ou recusar; guardar ator, data e motivo.

**Concluída quando:** um cliente envia um anúncio completo e a equipa consegue processá-lo do início ao fim.

### 3. Feed, pesquisa e detalhe

- Feed nacional com produtos aprovados e disponíveis.
- Página de detalhe com galeria, preço, localização e informação do vendedor conforme a operação VENDE.
- Pesquisa por texto, categoria e localização; filtros claros para Luanda e outras províncias.
- Estados de carregamento, sem resultados e erro adequados a ligações móveis.

**Concluída quando:** um comprador encontra e consulta um produto publicado no telemóvel.

### 4. Interesse e negociação

- Registar interesse associado ao comprador e ao produto.
- Permitir à equipa acompanhar interessados e propostas.
- Guardar contrapropostas, condições acordadas e histórico da conversa.
- Mostrar aos participantes o estado atual e os próximos passos.

**Concluída quando:** a equipa acompanha uma negociação completa sem perder o histórico das condições.

### 5. Pagamento, entrega e fecho

- Escolher os métodos de pagamento e o fluxo de validação usados em Angola.
- Registar valor, comissão, valor líquido do proprietário e referência/comprovativo.
- Registar método, responsável e confirmação de entrega.
- Guardar quem confirmou cada passo e quando.
- Fechar como vendido apenas quando pagamento e entrega estiverem confirmados para a mesma negociação.
- Definir tratamento de cancelamentos, disputas, reembolsos e falhas de entrega.

**Concluída quando:** uma venda normal e os casos de exceção ficam auditáveis do acordo ao pagamento do proprietário.

### 6. Preparação e lançamento

- Configurar base de dados, storage de fotos, domínio, HTTPS, cópias de segurança e monitorização.
- Rever permissões, proteção de dados, limites de uso e recuperação de conta.
- Fazer testes de aceitação com vendedores e compradores em Angola, incluindo redes lentas.
- Preparar builds e publicação para Android e iPhone; definir suporte e processo de incidentes.

**Concluída quando:** a equipa consegue operar o piloto e os clientes conseguem instalar e utilizar a aplicação publicada.

## Decisões a fechar antes das etapas dependentes

1. Quais métodos de pagamento estarão disponíveis no piloto e como a VENDE confirma cada um?
2. A VENDE recolhe e entrega os produtos ou coordena a entrega entre comprador e vendedor?
3. Que comissão será cobrada, em que momento e como será pago o proprietário?
4. A recuperação de conta será por email, SMS ou ambos? Qual provedor e remetente?
5. Que cidades/províncias e categorias entram primeiro no catálogo?

## Próxima entrega

Implementar a publicação completa com fotos, categoria e localização, juntamente com revisão operacional no painel. Manter as confirmações de pagamento e entrega como condições independentes para concluir a venda.

## Estratégia de procura e crescimento

O motor de aquisição e venda da VENDE — recolha de sinais agregados, análise de procura, descoberta de produtos, campanhas e acompanhamento até à compra — está definido em `maquina-de-vendas.md`.

## Escopo desta implementação

O módulo inicial de procura e oportunidades foi implementado no painel local para Angola, com registo manual de sinais agregados e acompanhamento de estado. A recolha automática de dados e a criação de campanhas continuam como etapas futuras.
