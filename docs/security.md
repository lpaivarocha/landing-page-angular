# Guia de Segurança — Repositório, Pipeline, VPS e Aplicação

Este documento consolida todas as camadas de segurança do projeto — com foco especial nas **configurações externas feitas direto no GitHub e na VPS**, que não ficam explícitas no código-fonte.

---

## 1. Configurações Diretas no GitHub (Fora do Código)

### 1.1 Code Security (`Settings → Code security`)
Recursos gratuitos para repositório público que devem permanecer **ativos**:

| Recurso | Status esperado | Para que serve |
| :--- | :--- | :--- |
| **Dependabot alerts** | `Enabled` | Monitora `package-lock.json` (`/` e `/api`) contra vulnerabilidades conhecidas (CVEs). |
| **Dependabot security updates** | `Enabled` | Abre PRs automáticos **somente** quando houver vulnerabilidade (CVE). Em `.github/dependabot.yml`, `open-pull-requests-limit: 0` desativa PRs de updates rotineiros sem afetar alertas/PRs de segurança. |
| **Secret scanning** | `Enabled` | Detecta tokens, chaves privadas ou credenciais expostas no histórico ou commits. |
| **Push protection** | `Enabled` | Bloqueia o `git push` antes mesmo do commit chegar ao remoto caso detecte um secret. |

**Onde chegam as notificações de segurança:**
- E-mail cadastrado na conta GitHub e sininho de notificações (personalizável em *Profile Settings → Notifications → Dependabot alerts*).
- Aba **Security → Dependabot** do repositório.
- Aba **Pull requests** (quando o *Dependabot security updates* abrir correção de CVE).

### 1.2 GitHub Environment (`Settings → Environments → production`)
Toda configuração sensível de produção vive exclusivamente no Environment `production` (nunca no repositório):
- **Secrets:** `VPS_HOST`, `VPS_SSH_KEY`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` (mín. 32 chars) e `ADMIN_TOTP_SECRET` (opcional, altamente recomendado para 2FA).
- **Variables (ou Secrets):** `APP_DOMAIN` (ex.: `example.com`), `VPS_USER`, `VPS_SSH_KNOWN_HOSTS`, `ADMIN_USERNAME`, `VPS_PORT` (opcional), `UMAMI_WEBSITE_ID` (opcional) e `UMAMI_SCRIPT_URL` (opcional, requer `UMAMI_WEBSITE_ID`).

### 1.3 Proteção da Branch `main` (Recomendado no GitHub)
Além dos hooks locais (`.githooks/`) e do workflow `pr-branch-check.yml`, recomenda-se manter um **Ruleset** ou **Branch Protection** na `main` em *Settings → Rules / Branches*:
- Bloquear push direto e force-push na `main`.
- Exigir Pull Request com status checks obrigatórios: `verify` e `Validate PR source branch`.

---

## 2. Pipeline CI/CD & Higiene de Repositório

- **Hooks locais (`.githooks/`):** em cada novo clone, ativar com `git config core.hooksPath .githooks` para bloquear commit/push direto na `main`.
- **Validação de branch de PR (`.github/workflows/pr-branch-check.yml`):** aceita exclusivamente branches `feature/*`, `hotfix/*` ou `dependabot/*` mirando `main`.
- **Deploy seguro (`.github/workflows/deploy.yml`):**
  - Define `timeout-minutes` em todos os jobs, exige `VPS_SSH_KNOWN_HOSTS` pré-configurado (proíbe *TOFU* via `ssh-keyscan`) e valida formato de `APP_DOMAIN`, `UMAMI_SCRIPT_URL` (`https://`) e `GHCR_ACTOR`.
  - Gera `/opt/landing-page/.api.env` isolado com `chmod 600` (montado apenas no container `api`), envia `deploy/backup-sqlite.sh` (`chmod 750`) e não despeja logs brutos de produção no CI.
  - Valida `/api/health` e a home via HTTPS após o deploy.
- **Testes de contrato (`scripts/deploy-config.spec.mjs`):** validam automaticamente headers de segurança no Caddy, isolamento Docker, privacidade (ausência de chaves privadas, e-mails pessoais, IPs públicos reais ou domínios hardcoded) e configuração do Dependabot.
- **Privacidade (Repositório Público):** nunca commitar `.env`, `*.sqlite`, `.ai-works/`, fotos privadas ou dados pessoais reais; usar apenas placeholders (`example.com`).

---

## 3. Infraestrutura VPS & Cabeçalhos HTTP (Docker + Caddy + UFW)

- **Firewall (UFW):** `deploy/vps-bootstrap.sh` habilita UFW liberando apenas `SSH`, `80/tcp`, `443/tcp` e `443/udp` (HTTP/3).
- **Isolamento e hardening Docker (`deploy/docker-compose.yml`, `api/Dockerfile`, `docker/nginx.conf`):**
  - Containers `app` (`nginxinc/nginx-unprivileged` na porta `8080`, `server_tokens off`, cache `immutable` restrito a bundles com hash) e `api` (porta `3000`, `/app` com dono `root:root`, apenas `/data` gravável por `node`) ficam na rede `internal`, **sem portas expostas no host**.
  - Todos os serviços aplicam `no-new-privileges:true`, `cap_drop: ["ALL"]`, `mem_limit` e `pids_limit`; `app` e `api` rodam com `read_only: true` e `tmpfs` limitado (`noexec,nosuid,nodev`).
  - Apenas o `caddy` expõe `80/tcp`, `443/tcp` e `443/udp` com TLS automático, conectando-se também à rede externa `web_proxy` para os vhosts `analytics.{$APP_DOMAIN}` (Umami) e `finance.{$APP_DOMAIN}`.
  - Rotação de logs habilitada (`json-file`, `max-size: 10m`, `max-file: 3`) e backup diário WAL-safe do SQLite (`deploy/backup-sqlite.sh` via `/etc/cron.d/landing-page-backup` às `03:15`, `chmod 600`, retenção automática de 14 dias).
- **Cabeçalhos HTTP e rotas SEO (`deploy/Caddyfile`):**
  - Globais no domínio principal (`{$APP_DOMAIN}`): `Strict-Transport-Security` (1 ano + `includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restritiva, remoção de `Server` e `Content-Security-Policy` (`default-src 'self'; script-src 'self' https://analytics.{$APP_DOMAIN}; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self'; connect-src 'self' https://analytics.{$APP_DOMAIN}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`).
  - Rotas administrativas (`header /admin*` com `defer`): `X-Robots-Tag: noindex, nofollow` e `Cache-Control: no-store, max-age=0`.
  - Rotas SEO públicas: rewrites de `/robots.txt` → `/api/seo/robots.txt` (`Disallow: /admin`), `/sitemap.xml` → `/api/seo/sitemap.xml` e `@social_bots` → `/api/seo/meta` (com origem canônica fixada via `APP_DOMAIN`).

---

## 4. Segurança da Aplicação (Fastify API + Angular)

- **Autenticação & 2FA (`api/src/routes/auth.routes.ts`, `api/src/auth/`):**
  - Senha armazenada apenas como hash `scrypt` assíncrono + comparação `timingSafeEqual`.
  - Suporte nativo a **2FA TOTP (RFC 6238)** via `ADMIN_TOTP_SECRET`, com `challengeToken` de uso único (TTL 5 min) e anti-replay de janela TOTP persistido no SQLite (`revoked_sessions`).
- **Sessão & Proteção CSRF:**
  - Cookie `cms_session` com `HttpOnly`, `SameSite=Strict`, `Secure` (produção), assinado com HMAC-SHA256 e `jti` revogável server-side no logout.
  - Validação `createRequireSameOrigin` (`api/src/auth/origin.ts`) em requisições mutáveis (`POST`/`PUT`/`PATCH`/`DELETE`) de `/api/auth/login`, `/api/auth/verify-2fa`, `/api/auth/logout` e `/api/admin/*`: compara `protocol + host` contra `publicOrigin` (`APP_DOMAIN`), bloqueia `http://` em produção e exige `Sec-Fetch-Site: same-origin` ou `Referer` same-origin quando `Origin` está ausente em produção (requisições `GET`/`HEAD`/`OPTIONS` são protegidas pelo cookie `SameSite=Strict` + `requireAuth`).
- **Anti-cache, Timeouts, Logs e Tratamento de Erros:**
  - `Cache-Control: no-store` em todas as respostas de `/api/auth/*` e `/api/admin/*`.
  - Timeouts explícitos no Fastify (`connectionTimeout: 10s`, `requestTimeout: 30s`, `keepAliveTimeout: 5s`) e redaction automática de `req.headers.cookie`, `req.headers.authorization` e `res.headers["set-cookie"]` no logger de produção.
  - Logs `warn` estruturados (`{ event, ip, reason }`) em falhas de login e 2FA — nunca logando senha, hash, token ou código TOTP.
  - `app.setErrorHandler` global (`api/src/app.ts`) mascara qualquer erro `5xx` inesperado como `{ error: 'Internal server error' }` (registrando o detalhe apenas no log interno do servidor).
- **Rate Limit & Limites de Payload:**
  - `5 req/min` em `/api/auth/login` e `/api/auth/verify-2fa`, `120 req/min` global (`/api/health` isento) e `bodyLimit: 512KB`.
- **SQL Injection & XSS:**
  - Todas as queries SQLite usam *prepared statements* parametrizados (`?`) em `node:sqlite`; payloads validados com Zod.
  - Renderizador Markdown próprio (`src/app/core/utils/markdown.util.ts`) com `escapeHtml` e whitelist estrita de protocolos `http(s)` / `https` para imagens.

---

## 5. Checklist Rápido de Auditoria Manual

- [ ] No GitHub: `Dependabot alerts`, `Dependabot security updates`, `Secret scanning` e `Push protection` ativos em *Settings → Code security*.
- [ ] No GitHub: `ADMIN_TOTP_SECRET` cadastrado no Environment `production` (2FA ativo no `/admin`).
- [ ] No GitHub: proteção/ruleset da branch `main` revisada.
- [ ] Em novos clones locais: `git config core.hooksPath .githooks` executado.
- [ ] Na VPS: apenas portas `SSH`, `80` e `443` abertas (`ufw status`) e `.api.env` com permissão `600`.
