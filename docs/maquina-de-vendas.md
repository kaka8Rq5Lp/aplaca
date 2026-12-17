# Máquina de vendas VENDE

## Tese

A VENDE mede a procura por categoria e localização, transforma sinais de procura em oportunidades concretas, encontra produtos e proprietários, prepara anúncios direcionados e acompanha o interessado até à compra. Cada resultado volta a alimentar a análise para melhorar a próxima campanha.

## Ciclo operacional

### 1. Recolher sinais de procura

A equipa acompanha a procura agregada por produto, categoria, localização e período. Sinais possíveis:

- Pesquisas, filtros, favoritos e pedidos registados dentro da VENDE.
- Tendências públicas de pesquisa e relatórios agregados de canais de divulgação.
- Cliques, contactos e conversões de campanhas da VENDE.
- Pedidos diretos recebidos pela equipa, com categoria, localização e urgência.
- Produtos disponíveis, preços e tempo de venda observados na operação.

**Registo mínimo:** termo/categoria, localização, período, fonte, volume ou índice, variação, confiança do sinal e data de recolha.

**Privacidade:** começar com dados agregados e sinais próprios da VENDE. Contactar proprietários quando os dados forem fornecidos à VENDE ou quando houver autorização para contacto; não criar perfis individuais a partir de atividade privada de navegação.

### 2. Analisar procura e oportunidade

A equipa agrupa termos em categorias, compara locais e períodos, identifica crescimento, sazonalidade, falta de oferta e nível de preço. Cada oportunidade recebe estado `detetada`, `em validação`, `aprovada`, `em procura de produto`, `anúncio ativo`, `convertida` ou `arquivada`.

A decisão deve considerar:

- Intensidade e tendência da procura.
- Oferta VENDE disponível e distância entre procura e oferta.
- Preço esperado, comissão e custos operacionais.
- Facilidade de recolha, conservação e entrega.
- Risco de fraude, danos, devolução ou baixa liquidez.

A equipa pode priorizar uma oportunidade, pedir mais dados, testar uma campanha pequena ou arquivá-la com motivo.

### 3. Encontrar o produto e o proprietário

- Pesquisar primeiro o inventário e os pedidos já existentes na VENDE.
- Abrir uma lista de procura ativa com produto, localização, preço-alvo e validade do sinal.
- Convidar proprietários que tenham dado os seus contactos para este fim ou contactar negócios por canais profissionais públicos.
- Registar origem do contacto, resposta, consentimento, produto, condição, preço mínimo do proprietário e disponibilidade.
- Confirmar que o proprietário aceita as condições de venda e a operação da VENDE antes de anunciar.

O painel deve mostrar quais as oportunidades ainda sem produto e quem está a tratar cada uma.

### 4. Preparar e divulgar anúncio direcionado

- Criar o anúncio a partir do produto confirmado: fotografias, condição, preço, categoria e localização.
- Associar o anúncio à oportunidade que o originou.
- Escolher canal, área geográfica, público definido pelo contexto da campanha, orçamento, período e chamada para ação.
- Testar a mensagem com orçamento controlado antes de ampliar uma campanha.
- Medir alcance, cliques, contactos válidos, custo por contacto e vendas atribuídas.

A equipa pode interromper ou ajustar campanhas quando o preço, disponibilidade ou procura mudarem.

### 5. Acompanhar até à compra

- O interessado contacta a VENDE através do anúncio ou da app.
- Registar o produto, campanha/origem, comprador, proposta, condições e responsável da equipa.
- Disponibilizar um pedido voluntário de produto com autorização explícita de contacto; guardar produto procurado, categoria, localidade em Luanda, telefone/email e origem do anúncio.
- Capturar palavra-chave e campanha dos parâmetros do link (`utm_term`, `utm_campaign`, `utm_source`) quando existirem.
- Responder, negociar, confirmar disponibilidade e coordenar pagamento e entrega.
- Registar pagamento e entrega em separado; a venda só termina depois de ambos confirmados.
- Registar motivo quando o interessado não compra: preço, localização, condição, demora, indisponibilidade ou outro.

### 6. Aprender com o resultado

Depois de cada campanha, comparar a estimativa com os resultados reais: procura, contactos, propostas, vendas, tempo de venda, receita/comissão, custo de divulgação e motivo de perda. Atualizar a prioridade da categoria e da localização com estes dados.

## Métricas do motor

- Procura observada por categoria e localização.
- Oportunidades aprovadas e percentagem com produto encontrado.
- Tempo entre identificar procura e publicar o produto.
- Anúncios ativos, contactos válidos e custo por contacto.
- Conversão de contacto em proposta, de proposta em pagamento e de pagamento em entrega.
- Percentagem de vendas concluídas, tempo até à venda e motivo de não conversão.
- Receita líquida por venda e custo de aquisição da venda.
- Compradores e proprietários que voltam a usar a VENDE.

## Capacidades de produto necessárias

### Painel admin

- Módulo **Procura** com filtros por categoria, localização, período, fonte e estado.
- Módulo **Oportunidades** com prioridade, responsável, produto procurado, preço-alvo e prazo.
- Módulo **Proprietários** com origem do contacto e autorização/contactabilidade registadas.
- Módulo **Campanhas** com canal, público, orçamento, resultados e produtos associados.
- Módulo **Funil** que liga sinal → oportunidade → proprietário/produto → anúncio → contacto → venda.

### App e API

- Associar pesquisa e contacto ao produto e origem de campanha, sem expor dados internos ao público.
- Capturar eventos de produto visto, pesquisa, contacto, proposta, pagamento e entrega.
- Nesta versão, guardar a localização dentro de Angola e usar AOA/Kz. Não incluir dados nem fluxos de outros países.

## Ordem de execução

1. Medir procura e contactos que já acontecem manualmente; manter uma folha/painel admin simples de oportunidades.
2. Ligar produtos, proprietários, campanhas e contactos por identificadores comuns.
3. Criar o módulo admin de procura e oportunidades.
4. Automatizar apenas os sinais que provarem valor no piloto.
5. Lançar campanhas pequenas, medir custo e conversão, e ajustar as categorias/localizações.
6. Manter campanhas, pagamentos, entrega e métricas restritos a Angola nesta versão. A expansão internacional fica para uma fase futura, depois de validar o motor local.

## Regra de expansão

## Âmbito geográfico

A VENDE opera em Angola apenas nesta fase: país `AO`, moeda `AOA`/Kz e localização angolana. O painel não permite escolher outro país. A possibilidade de expansão internacional será reavaliada depois de o ciclo procura → oferta → anúncio → compra estar comprovado em Angola.
