# ADR-0005: Security Hardening and Optional Zero-Dependency TOTP 2FA

- **Status:** `Accepted` *(Amended 2026-12-27)*
- **Date:** `2026-12-18`

## Context
Com a exposição pública do CMS (`api/`) e do painel `/admin` em uma VPS própria, a autenticação simples baseada apenas em senha e cookie stateless não oferece defesa em profundidade suficiente contra roubo de sessão, ataques CSRF, bloqueio do event loop em tentativas de login, escalação de privilégio em container ou injeção de scripts (XSS). O projeto mantém a premissa de usar 100% tecnologias open-source gratuitas e minimizar dependências externas.

## Decision
1. **Hardening de Sessão, Autenticação e Runtime (`api/src/`):**
   - **Hash `scrypt` assíncrono** para evitar bloqueio do event loop sob tentativas concorrentes de login.
   - **Revogação server-side via `jti`:** cada sessão assinada inclui identificador único (`jti`) validado/revogado no SQLite (`revoked_sessions`), garantindo invalidação real no logout.
   - **Proteção CSRF por `Origin`:** `createRequireSameOrigin` valida `protocol + host` (bloqueando `http://` em produção e validando contra `publicOrigin` derivado de `APP_DOMAIN`/`PUBLIC_SITE_URL`); em produção, mutações sem header `Origin` falham por padrão salvo `Sec-Fetch-Site: same-origin` ou `Referer` same-origin, complementando cookies `HttpOnly; SameSite=Strict`.
   - **Resiliência HTTP e logs:** timeouts explícitos no Fastify (`10s`/`30s`/`5s`), redaction de headers sensíveis (`cookie`, `authorization`, `set-cookie`) no logger de produção, `/api/health` isento do rate limit global e shutdown gracioso idempotente.
2. **2FA TOTP (RFC 6238) Opcional e Zero-Dependency:**
   - Implementação pura em `node:crypto` (`api/src/auth/totp.ts`) seguindo RFC 6238 (HMAC-SHA1, 6 dígitos, janela de 30s com tolerância ±1 passo e segredo Base32).
   - Ativado automaticamente quando `ADMIN_TOTP_SECRET` está configurado no ambiente de produção; `POST /api/auth/login` retorna `{ authenticated: false, requiresTwoFactor: true, challengeToken }` (token HMAC assinado de uso único, TTL 300s, mantido apenas em memória no cliente) e `POST /api/auth/verify-2fa` valida o código TOTP com anti-replay (`jti` e passo TOTP persistidos em `revoked_sessions`) antes de emitir o cookie final `cms_session`.
   - CLI local (`npm --prefix api run generate-totp`) para geração de segredo e URI `otpauth://` compatível com apps autenticadores padrão.
3. **Hardening de Container, Rede, Backup e CSP:**
   - Frontend servido com `nginxinc/nginx-unprivileged:1.27-alpine` na porta `8080` (`server_tokens off`), `/app` da API mantido como `root:root` (apenas `/data` gravável por `node`), e containers Compose endurecidos com `no-new-privileges:true`, `cap_drop: ["ALL"]` (`NET_BIND_SERVICE` no `caddy`), `mem_limit` e `pids_limit`, além de `read_only: true` e `tmpfs` limitado (`noexec,nosuid,nodev`) em `app` e `api`.
   - Segredos da API isolados em `/opt/landing-page/.api.env` (`chmod 600`), montado apenas no container `api`; backups diários WAL-safe do SQLite via `deploy/backup-sqlite.sh` (`VACUUM INTO`, `gzip`, `chmod 600`, retenção automática de 14 dias).
   - Caddy aplica **Content-Security-Policy** restrita (`default-src 'self'`, `script-src 'self' https://analytics.{$APP_DOMAIN}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' https: data:`, `font-src 'self'`, `connect-src 'self' https://analytics.{$APP_DOMAIN}`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`) e build Angular configurado com `optimization.styles.inlineCritical: false` para impedir injeção de CSS crítico inline / script loader do Beasties bloqueado pela CSP.

## Alternatives Considered
1. **Bibliotecas externas de TOTP (`otplib`, `speakeasy`):** rejeitadas por adicionarem cadeia de dependências para um algoritmo padronizado (RFC 6238) que pode ser implementado e testado de forma determinística (~160 linhas) usando `node:crypto`.
2. **Provedor de identidade externo (Auth0 / GitHub OAuth):** descartado para manter a operação 100% *self-hosted*, gratuita e independente de terceiros.
3. **2FA obrigatório em todos os ambientes:** descartado para preservar ergonomia no desenvolvimento local, mantendo ativação automática por variável de ambiente em produção.

## Consequences
- **Positive:** defesa em profundidade (CSP + unprivileged container + CSRF + revogação real + 2FA TOTP); zero dependências externas adicionais para criptografia/2FA; fácil verificação automatizada em testes unitários e de contrato (`scripts/deploy-config.spec.mjs`).
- **Negative / Trade-offs:** revogação `jti` introduz uma leitura leve no SQLite por requisição autenticada (irrelevante para o volume de um painel single-user); recuperação de perda do app autenticador depende de acesso ao GitHub Environment `production` para rotacionar `ADMIN_TOTP_SECRET`.
