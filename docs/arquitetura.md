# Arquitetura inicial

## Objetivo

Construir um produto operacional, começando pela app mobile e pelo painel administrativo. A arquitetura deve permitir publicar produtos, gerir a operação VENDE, divulgar anúncios, negociar e acompanhar pagamento e entrega.

## Componentes

- **Mobile:** autenticação, navegação, publicação, catálogo, pesquisa, conversas, vendas e perfil.
- **Admin:** dashboard operacional e gestão de produtos, negociações, pagamentos e utilizadores.
- **Backend:** persistência de dados, armazenamento de fotos, notificações e lógica de negócio central.

## Limites de responsabilidade

- A app mobile recolhe ações e dados do utilizador e apresenta o estado atual dos produtos e vendas.
- O painel administrativo permite à equipa rever e gerir os processos operacionais, mantendo registo das alterações.
- O backend é a fonte de verdade para estados, permissões e transições de negócio. A app e o painel não devem concluir vendas apenas por atualização visual local.
- Fotos e outros ficheiros ficam no serviço de storage; os registos de negócio guardam referências e metadados.

## Entidades iniciais

- **Utilizador:** identidade, contactos, perfil e estado da conta.
- **Produto:** proprietário, título, descrição, preço pedido, categoria, localização, fotos e estado operacional.
- **Negociação:** produto, interessados, propostas, condições acordadas e estado.
- **Conversa/Mensagem:** participantes, conteúdo, datas e referência à negociação quando aplicável.
- **Pagamento:** valor, comissão, destinatário, referência de pagamento, confirmação e estado.
- **Entrega:** método, condições, responsável, confirmação e estado.
- **Registo de atividade:** ator, ação, entidade, data e valores relevantes para auditoria.

## Princípio de estados

Os estados devem ser explícitos e validados no backend. A conclusão da venda requer duas confirmações associadas à negociação: pagamento confirmado e entrega confirmada. Interesse, conversa, proposta ou acordo isolado não concluem a venda.

## Fases de entrega

1. Fundação: projeto, identidade, navegação e autenticação.
2. Publicação: fotos, preço e submissão do produto.
3. Operações VENDE: receção, revisão e gestão dos produtos no admin.
4. Divulgação: feed nacional, pesquisa, categorias e localização.
5. Negociação: interessados, propostas, conversas e acompanhamento.
6. Pagamentos: confirmação, comissão e pagamento ao proprietário.
7. Lançamento: testes e publicação Android/iPhone.

## Decisões em aberto

- Framework mobile e framework do painel.
- Provedor de autenticação, base de dados e storage.
- Métodos de pagamento e logística disponíveis em Angola.
- Política de comissão, verificação de identidade e retenção de dados.

## Base inicial implementada

A primeira fatia usa uma API Node.js sem dependências externas e grava os dados em JSON local. A interface web responsiva dá para abrir num telemóvel ou computador. A área administrativa está servida em `/admin`.

Esta execução local serve para dar forma ao fluxo e à operação. Ainda não inclui autenticação, pagamentos reais, upload de fotos, serviço cloud ou aplicação nativa empacotada para as lojas. A API só escuta em `127.0.0.1` por segurança e não deve ser exposta diretamente à internet.

## Contas e sessões

- Registo obrigatório com nome, telefone, email e palavra-passe.
- Login de cliente aceita telefone ou email; o painel tem endpoint próprio de login administrativo.
- Palavras-passe são guardadas com hash scrypt e salt individual; sessões usam cookie HttpOnly com validade de 30 dias e armazenamento do hash do token no servidor.
- O perfil mostra contactos e os produtos entregues à VENDE, com o estado operacional de cada um.
- A primeira conta de administrador é criada uma única vez no painel local. Novas contas públicas recebem apenas o papel de cliente.
- Recuperação cria um token de utilização única com validade de uma hora. No modo local, a ligação aparece no terminal do servidor; para produção tem de ser entregue por um provedor de SMS ou email.

## Limites do login local

Esta implementação é para desenvolvimento local. O servidor só aceita ligações em `127.0.0.1`; o primeiro administrador pode ser configurado localmente enquanto não existir outro. Antes de publicar, trocar o armazenamento JSON por serviço de dados adequado, ativar HTTPS, configurar limites contra abuso e ligar um provedor de email/SMS. Não expor este servidor diretamente à internet.
