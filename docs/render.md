# Publicação no Render

O projeto está preparado para correr no Render como Web Service Node, com PostgreSQL.
O Blueprint em `render.yaml` cria o serviço web e a base de dados e liga-os por
`DATABASE_URL`.

## O que foi preparado

- `render.yaml` define o serviço `aplaca` (plano free, região Frankfurt) e a base
  `aplaca-db`.
- `backend/postgres-store.mjs` guarda o estado da aplicação na tabela
  `vende_state` (PostgreSQL) e cria a tabela automaticamente no arranque.
- `backend/server.mjs` usa `VENDE_STORAGE=postgres` quando definido, escuta em
  `0.0.0.0` (variável `HOST`) e usa o `PORT` fornecido pelo Render.
- Cookies de sessão recebem `Secure` quando o pedido chega por HTTPS atrás do proxy.
- O primeiro administrador exige `VENDE_ADMIN_BOOTSTRAP_TOKEN` quando o
  armazenamento é remoto.
- `package.json` inclui `pg` para ligar ao PostgreSQL.

## Passos de publicação

1. Fazer login no Render: `render login` (ou usar o dashboard).
2. No dashboard, abrir **New > Blueprint**, escolher o repositório GitHub
   `aplaca` e confirmar o `render.yaml`.
3. Esperar pelo deploy e confirmar `https://<servico>.onrender.com/api/health`.
4. Abrir **Environment** do serviço `aplaca`, copiar o valor gerado de
   `VENDE_ADMIN_BOOTSTRAP_TOKEN`.
5. Abrir `https://<servico>.onrender.com/admin`, usar o formulário de configuração
   inicial do administrador com esse código e criar a conta da equipa.
6. Remover o `VENDE_ADMIN_BOOTSTRAP_TOKEN` do Environment (ou rodá-lo) depois
   de o primeiro admin existir.

## Alternativa por CLI

```powershell
render services create --name aplaca --type web_service `
  --repo https://github.com/kaka8Rq5Lp/aplaca --runtime node --plan free `
  --region frankfurt --build-command "npm ci" --start-command "npm start" `
  --health-check-path /api/health --env-var "VENDE_STORAGE=postgres" ...
```

É mais simples usar o Blueprint porque também cria a base de dados e a ligação.

## Limites importantes

- O Render **free** adormece o serviço após inatividade; o primeiro pedido pode
  demorar alguns segundos.
- O **Render Postgres free expira 30 dias após a criação** (14 dias de tolerância
  para fazer upgrade). Antes disso, atualizar para um plano pago do Render ou
  apontar `DATABASE_URL` para um Postgres externo (por exemplo Neon ou Supabase)
  e remover a base `aplaca-db` do Blueprint/ dashboard.
- O sistema de ficheiros do serviço free é efémero; por isso o armazenamento
  remoto usa PostgreSQL e não o `backend/database/data.json` local.
- A recuperação de palavra-passe ainda não envia email/SMS; no modo produção a
  ligação de recuperação não é impressa. Configurar um provedor antes de abrir
  a utilizadores reais.
- Esta configuração não copia as contas/produtos de teste de `data.json`.

## Verificação local do modo PostgreSQL

```powershell
$env:VENDE_STORAGE = "postgres"
$env:DATABASE_URL = "postgres://user:pass@host:5432/aplaca?sslmode=require"
$env:VENDE_ADMIN_BOOTSTRAP_TOKEN = "codigo-forte"
$env:HOST = "127.0.0.1"
npm start
```
