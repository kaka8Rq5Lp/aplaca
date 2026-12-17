# Publicação na Netlify

## Preparação feita no projeto

- `netlify.toml` publica o site gerado em `dist/` e aponta para `netlify/functions/`.
- `scripts/build-site.mjs` reúne a app e o painel na pasta estática de publicação.
- `/api/*` passa pela Netlify Function `netlify/functions/api.mjs`.
- `backend/netlify-store.mjs` usa a base Postgres da Netlify no deploy, mantendo o JSON apenas para execução local.
- `netlify/database/migrations/0001_create_vende_state.sql` cria a base inicial.
- `.gitignore` mantém fora do Git os dados e credenciais locais, incluindo as contas de teste.

## Passos necessários na conta Netlify

1. Autenticar o Netlify CLI e criar/associar o site.
2. Executar `netlify database init` numa conta com um plano que permita Netlify Database. A Netlify aplica a migração no deploy.
3. Configurar `VENDE_ADMIN_BOOTSTRAP_TOKEN` como variável secreta do site. Usar um código aleatório forte; não o guardar no Git.
4. Configurar um provedor de email ou SMS para recuperação de palavra-passe; o fluxo atual de recuperação só funciona no servidor local.
5. Publicar primeiro um deploy de pré-visualização, confirmar que a app, o login e o envio de leads funcionam, e só então publicar em produção.
6. Abrir `/admin`, criar a primeira conta admin com o código de configuração e depois remover o segredo de bootstrap da configuração do site.

## Dados

O banco remoto começa vazio. Os utilizadores de teste e o produto de exemplo em `backend/database/data.json` não são copiados para Netlify. A configuração não contém credenciais. Não executar `netlify deploy --prod` até a pré-visualização ter sido revista.

## Limites atuais

Esta configuração prepara um piloto funcional na Netlify. O armazenamento remoto inicial mantém o estado da aplicação num documento JSONB transacional para simplificar a migração do MVP local. À medida que tráfego e concorrência crescerem, dividir os registos em tabelas relacionais e otimizar consultas.
