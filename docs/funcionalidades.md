# Funcionalidades

## Aplicação mobile

### Fundação
- Criar conta, iniciar sessão e terminar sessão.
- Recuperar acesso e gerir dados básicos do perfil.
- Navegação clara entre início, publicar, conversas, vendas e perfil.

### Publicação
- Tirar ou selecionar até 8 fotos do produto, com galeria e capa definida pela primeira foto.
- Informar título, descrição, preço pedido, categoria e localização.
- Rever e submeter o anúncio.
- Consultar o estado de revisão e acompanhar o produto publicado.

### Descoberta
- Feed nacional de produtos disponíveis.
- Pesquisa por texto e filtros por categoria e localização.
- Página de detalhe com fotos, preço, descrição e ação para demonstrar interesse.
- Formulário público para pedir um produto ainda não encontrado: produto, categoria, localidade em Luanda, nome, telefone, orçamento opcional e autorização de contacto.
- Captura de `utm_source`, `utm_campaign` e `utm_term`/palavra-chave quando a visita chega com esses parâmetros no link.

### Negociação e acompanhamento
- Consultar interessados e propostas recebidas no contexto do produto.
- Conversar com a equipa VENDE e, conforme a operação definida, com interessados.
- Ver condições acordadas e estado de pagamento e entrega.
- Receber notificações sobre atualizações relevantes.

## Painel administrativo

- Dashboard com filas e indicadores operacionais.
- Módulo Procura e Oportunidades limitado a Angola: registar categoria, localização, origem do sinal, nível e tendência de procura, volume, preço-alvo e notas.
- Acompanhar cada oportunidade pelos estados detetada, em validação, aprovada, à procura de produto, anúncio ativo, convertida ou arquivada.
- Módulo Leads com pedidos de produto enviados voluntariamente, contactos e autorização registada; agrupar pedidos por produto/localidade e acompanhar o contacto até conversão.
- Rever, aprovar, pedir correções, suspender e gerir produtos.
- Acompanhar interessados, propostas e negociações.
- Registar e confirmar pagamentos conforme evidência e procedimento interno.
- Acompanhar entrega e respetiva confirmação.
- Gerir utilizadores e consultar histórico de atividade.

## Resultado funcional da primeira versão

Um proprietário consegue submeter um produto; a equipa consegue revê-lo no painel; o produto aprovado pode ser descoberto; um interessado pode iniciar contacto/proposta; e a equipa consegue acompanhar a negociação, pagamento e entrega até ao estado final correto.

## Login e administração

A primeira conta de administrador pode ser criada em `/admin` enquanto não existir um administrador. Depois, o bloco de configuração desaparece; os registos normais criam contas de cliente. O acesso a cada rota administrativa e ação é validado no backend.

A primeira palavra-passe deve ter pelo menos 11 caracteres. O login cria um cookie de sessão HttpOnly com validade de 30 dias. No fluxo local, o pedido de recuperação imprime uma ligação de uso único no terminal onde `npm start` está a correr. A aplicação não envia email ou SMS até ser ligado um provedor.

