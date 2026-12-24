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
- **Secrets:** `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_SSH_KNOWN_HOSTS`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` (mín. 32 chars) e `ADMIN_TOTP_SECRET` (opcional, altamente recomendado para 2FA).
- **Variables:** `APP_DOMAIN` (ex.: `example.com`) e `UMAMI_WEBSITE_ID` (opcional).

### 1.3 Proteção da Branch `main` (Recomendado no GitHub)
Além dos hooks locais (`.githooks/`) e do workflow `pr-branch-check.yml`, recomenda-se manter um **Ruleset** ou **Branch Protection** na `main` em *Settings → Rules / Branches*:
- Bloquear push direto e force-push na `main`.
- Exigir Pull Request com status checks obrigatórios: `verify` e `Validate PR source branch`.

---

## 2. Pipeline CI/CD & Higiene de Repositório

- **Hooks locais (`.githooks/`):** em cada novo clone, ativar com `git config core.hooksPath .githooks` para bloquear commit/push direto na `main`.
- **Validação de branch de PR (`.github/workflows/pr-branch-check.yml`):** aceita exclusivamente branches `feature/*`, `hotfix/*` ou `dependabot/*` mirando `main`.
- **Deploy seguro (`.github/workflows/deploy.yml`):**
  - Exige `VPS_SSH_KNOWN_HOSTS` pré-configurado (proíbe *TOFU* via `ssh-keyscan`).
  - Gera `/opt/landing-page/.api.env` isolado com `chmod 600` (montado apenas no container `api`).
  - Valida `/api/health` e a home via HTTPS após o deploy.
- **Testes de contrato (`scripts/deploy-config.spec.mjs`):** validam automaticamente headers de segurança no Caddy, isolamento Docker, privacidade (ausência de chaves privadas, e-mails pessoais, IPs públicos reais ou domínios hardcoded) e configuração do Dependabot.
- **Privacidade (Repositório Público):** nunca commitar `.env`, `*.sqlite`, `.ai-works/`, fotos privadas ou dados pessoais reais; usar apenas placeholders (`example.com`).

---

## 3. Infraestrutura VPS & Cabeçalhos HTTP (Docker + Caddy + UFW)

- **Firewall (UFW):** `deploy/vps-bootstrap.sh` habilita UFW liberando apenas `SSH`, `80/tcp` e `443/tcp`.
- **Isolamento de rede Docker (`deploy/docker-compose.yml`):**
  - Containers `app` (`nginxinc/nginx-unprivileged` na porta `8080`) e `api` (porta `3000`) ficam na rede `internal`, **sem portas expostas no host**.
  - Apenas o `caddy` expõe `80` e `443` com TLS automático.
  - Rotação de logs habilitada (`json-file`, `max-size: 10m`, `max-file: 3`).
- **Cabeçalhos HTTP (`deploy/Caddyfile`):**
  - Globais: `Strict-Transport-Security` (1 ano + `includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restritiva, remoção de `Server` e `Content-Security-Policy` (`default-src 'self'`, `script-src 'self' https://analytics.{$APP_DOMAIN}`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`).
  - Rotas administrativas (`header /admin*` com `defer`): `X-Robots-Tag: noindex, nofollow` e `Cache-Control: no-store, max-age=0`.
  - `robots.txt` (`/api/seo/robots.txt`) também declara `Disallow: /admin`.

---

## 4. Segurança da Aplicação (Fastify API + Angular)

- **Autenticação & 2FA (`api/src/routes/auth.routes.ts`, `api/src/auth/`):**
  - Senha armazenada apenas como hash `scrypt` assíncrono + comparação `timingSafeEqual`.
  - Suporte nativo a **2FA TOTP (RFC 6238)** via `ADMIN_TOTP_SECRET`, com `challengeToken` de uso único (TTL 5 min) e anti-replay de janela TOTP persistido no SQLite (`revoked_sessions`).
- **Sessão & Proteção CSRF:**
  - Cookie `cms_session` com `HttpOnly`, `SameSite=Strict`, `Secure` (produção), assinado com HMAC-SHA256 e `jti` revogável server-side no logout.
  - Validação `requireSameOrigin` em `POST /api/auth/login`, `POST /api/auth/verify-2fa`, `POST /api/auth/logout` e todas as rotas `/api/admin/*`.
- **Anti-cache, Logs e Tratamento de Erros:**
  - `Cache-Control: no-store` em todas as respostas de `/api/auth/*` e `/api/admin/*`.
  - Logs `warn` estruturados (`{ event, ip, reason }`) em falhas de login e 2FA — nunca logando senha, hash, token ou código TOTP.
  - `app.setErrorHandler` global (`api/src/app.ts`) mascara qualquer erro `5xx` inesperado como `{ error: 'Internal server error' }` (registrando o detalhe apenas no log interno do servidor).
- **Rate Limit & Limites de Payload:**
  - `5 req/min` em `/api/auth/login` e `/api/auth/verify-2fa`, `120 req/min` global e `bodyLimit: 512KB`.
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
