# ADR-0003: Deploy em VPS Ubuntu com GitHub Actions, GHCR e Caddy

- **Status:** `Amended` (evoluído por `ADR-0004` e `ADR-0005`)
- **Date:** `2026-12-12`

## Context
A aplicação Angular já conta com `Dockerfile` multi-stage (`node:22-alpine` → `nginx:1.27-alpine`) e geração em runtime de `/config.json` via `docker/entrypoint.sh` (ADR-0001). Precisamos automatizar CI/CD para uma VPS Ubuntu vazia mantendo:
- Máxima simplicidade operacional e segurança (HTTPS automático, menor privilégio e isolamento de portas).
- Privacidade total no repositório público (nenhum dado pessoal, IP ou domínio hardcoded no Git).
- Facilidade de atualizar variáveis `APP_*` ou reconstruir a VPS do zero sem perda de estado manual.

## Decision
1. **Build no GitHub Actions + Registry no GHCR (`ghcr.io`):**
   - A imagem é construída no runner do GitHub Actions apenas após `verify` (testes + build) passar, e publicada no `ghcr.io` com tag imutável `sha-<short>` e `latest`. A VPS apenas executa `docker compose pull`, evitando consumo de CPU/RAM de build Node/Angular na VPS.
2. **Reverse Proxy & TLS Automático com Caddy (`caddy:2-alpine`):**
   - `deploy/docker-compose.yml` isola o container `app` em rede interna Docker (sem portas publicadas no host) e expõe apenas `80`, `443/tcp` e `443/udp` pelo `caddy`.
   - `deploy/Caddyfile` usa `{$APP_DOMAIN}` para HTTPS automático via Let's Encrypt, redirecionamento permanente `www.{$APP_DOMAIN}` → `https://{$APP_DOMAIN}` e headers básicos de segurança.
3. **GitHub Environment `production` como fonte única da verdade:**
   - Credenciais SSH, `APP_DOMAIN` e variáveis `APP_*` ficam em GitHub Secrets/Variables. Durante o deploy, o pipeline gera `.env` com permissão `600` em `/opt/landing-page/.env` sem logar valores sensíveis.
4. **Bootstrap idempotente e menor privilégio (`deploy/vps-bootstrap.sh`):**
   - Um script idempotente prepara a VPS Ubuntu vazia instalando Docker + Compose plugin, configurando UFW (`22`, `80`, `443`) e criando um usuário dedicado `deploy` no grupo `docker` (sem exigir acesso `root` no GitHub Actions).

## Consequences
- **Positivas:** zero gerenciamento manual de certificados/Certbot, rollback trivial por tag `sha-<short>`, VPS facilmente reprodutível do zero, e atualização de bio/links diretamente pelo GitHub.
- **Trade-offs:** o usuário `deploy` pertence ao grupo `docker` (que possui poder operacional sobre containers no host); para mitigar riscos, a chave SSH é exclusiva do pipeline e o acesso externo da VPS fica restrito às portas `22/80/443`.

## Evolution Notes
- **Dual-image & unprivileged frontend (`ADR-0004`, `ADR-0005`):** o pipeline passou a publicar duas imagens no GHCR (`app` baseado em `nginxinc/nginx-unprivileged:1.27-alpine` na porta `8080`, sem `entrypoint.sh`/`/config.json`, e `api` Fastify + SQLite).
- **Isolamento de segredos:** variáveis `APP_*` de perfil foram removidas em favor do CMS SQLite; credenciais da API ficam isoladas em `/opt/landing-page/.api.env` (`chmod 600`), montado exclusivamente no container `api`.
- **Caddy:** roteia `/api/*` → `api:3000` e `/*` → `app:8080`, aplicando headers de segurança incluindo CSP restrita (`script-src 'self'`, `frame-ancestors 'none'`).
- **Higiene de disco & CI seletivo:** o gatilho `push` usa `paths-ignore` para docs/arquivos de dev, o deploy remove imagens antigas sem uso há mais de 7 dias (`docker image prune -af --filter "until=168h"`) e os containers aplicam rotação de logs (`json-file`, `10m` × `3` arquivos no Compose e em `/etc/docker/daemon.json` no bootstrap).
