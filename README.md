# APlaca

**Tirou foto. Meteu preço. A gente vende por ti!**  
Primeiro Angola. Depois, o mundo.

A APlaca ajuda proprietários a vender produtos com apoio da equipa. A regra central é simples: interesse ou proposta não conclui uma venda; é preciso confirmar pagamento e entrega.

## Base local disponível

A primeira base funcional inclui uma experiência mobile-first para submeter e descobrir produtos, um painel de operações, e uma API local que guarda os registos em `backend/database/data.json`. A equipa pode rever/publicar produtos e registar pagamento e entrega. A API bloqueia a conclusão enquanto faltar qualquer uma dessas confirmações.

Para iniciar, abre um terminal nesta pasta e executa:

```powershell
npm start
```

- App: http://127.0.0.1:4173
- Painel: http://127.0.0.1:4173/admin

Os dados de teste ficam guardados localmente em `backend/database/data.json`.

## Estrutura

- `mobile/` experiência responsiva para telemóvel e feed/publicação
- `backend/` API, persistência local e regras de negócio
- `admin/` painel de operações APlaca
- `docs/` arquitetura, funcionalidades e regras de negócio

# Próxima evolução

Esta base é para operação local e validação inicial. Antes de disponibilizar na internet ou tratar dados reais, falta integrar autenticação e permissões, base de dados e armazenamento de fotos adequados, pagamentos e confirmação de entrega. Os projetos nativos Android e iOS já estão configurados com Capacitor — ver [`docs/mobile.md`](docs/mobile.md).

## Autenticação local

O registo e o login já funcionam na aplicação. O primeiro administrador configura-se em `http://127.0.0.1:4173/admin`.

Para recuperar uma palavra-passe no modo local, pede a recuperação na app e copia a ligação que aparece no terminal do servidor. Essa ligação expira após uma hora e só pode ser usada uma vez. Ainda não há envio por email ou SMS.

## Plano de desenvolvimento

O roteiro por etapas e os critérios de conclusão estão em [`docs/plano-de-desenvolvimento.md`](docs/plano-de-desenvolvimento.md). A próxima entrega proposta é a publicação completa com fotos, categoria, localização e revisão da equipa no painel.

## Máquina de vendas

A estratégia que liga procura, análise, produto, anúncio e comprador está documentada em [`docs/maquina-de-vendas.md`](docs/maquina-de-vendas.md).

## Procura em Angola

O painel de operações inclui o módulo Procura e Oportunidades, com registos de sinais agregados por categoria e localização, estados de acompanhamento e valores em Kz. Nesta etapa, o escopo está limitado a Angola.

## Pedidos de compradores

A app tem um formulário voluntário para quem procura um produto que ainda não encontrou. O contacto fica no painel de Leads apenas depois da autorização de contacto; a origem, palavra-chave e campanha são guardadas quando vêm nos parâmetros do link. Esta cópia local não está publicada na Internet e ainda não está ligada a fontes externas de pesquisa nem a plataformas de anúncios.

## Publicação na Netlify

O projeto está preparado para build e deploy com Netlify Functions e base de dados. Os passos de ligação da conta, configuração da base e publicação de preview estão em [`docs/netlify.md`](docs/netlify.md).

## Publicação no Render

O deploy no Render usa um Web Service Node com PostgreSQL e está descrito em [`docs/render.md`](docs/render.md). O ficheiro `render.yaml` cria o serviço e a base de dados.

## App Android e iOS

Os projetos nativos Capacitor estão em `android/` e `ios/`, com a interface de `mobile/` empacotada e a API a apontar para `https://aplaca.onrender.com`. O APK debug é gerado pelo workflow `.github/workflows/android.yml` e o app de Simulador iOS por `.github/workflows/ios.yml`. Instruções de build, assinatura e publicação em [`docs/mobile.md`](docs/mobile.md).
