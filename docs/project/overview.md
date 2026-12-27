# Project Overview

- **Project Name:** `landing-page-angular`
- **Last Updated:** `2026-12-27`

## Vision & Objective
Oferecer uma landing page pessoal e *dev log* minimalista *full-stack*, *self-hosted* e 100% open-source para um desenvolvedor publicar descobertas sobre desenvolvimento com IA, apresentar projetos técnicos (*case studies*) e manter seu perfil profissional (bio em Markdown, foto, LinkedIn e GitHub), hospedada em VPS própria sem expor dados pessoais ou credenciais no repositório público.

## Target Users / Personas
- **Visitantes / Desenvolvedores:** leem posts técnicos e estudos de caso de projetos em seu idioma preferido (`pt-BR`, `en` ou `fr-CA`) e com tema adaptativo (`system` / `dark` / `light`).
- **Recrutadores / Parceiros:** conhecem o perfil profissional, projetos com links GitHub/Demo e acessam rapidamente LinkedIn e GitHub.
- **Autor (Desenvolvedor):** gerencia posts, projetos (`draft`/`published`) em Markdown e dados do perfil diretamente pelo painel `/admin` protegido por autenticação com 2FA TOTP opcional.

## Core Capabilities (In Scope)
- Listagem e leitura de posts (`/`, `/posts/:slug`) e projetos (`/projects`, `/projects/:slug`) em Markdown sanitizado contra XSS nos 3 idiomas (`pt-BR`, `en`, `fr-CA`), com detecção automática pelo navegador, fallback `en` e estados explícitos de `loading`/`error`.
- Página `/about` com foto de perfil HTTPS, bio em Markdown sanitizado e links sociais (LinkedIn e GitHub).
- SEO e social preview dinâmicos (`/robots.txt`, `/sitemap.xml` e meta tags Open Graph/Twitter para crawlers via `/api/seo/meta`) + integração opcional com Umami analytics (`UMAMI_WEBSITE_ID`).
- Tema minimalista adaptativo (`system` / `dark` / `light`) compatível com CSP estrita.
- CMS próprio (`api/` em Fastify + `node:sqlite`) e painel `/admin` *lazy-loaded* para gestão de posts, projetos e perfil sem necessidade de redeploy.
- Autenticação single-user endurecida (`scrypt` assíncrono, cookie `HttpOnly; SameSite=Strict`, revogação server-side `jti`, CSRF `Origin` com `protocol + host` e `Sec-Fetch-Site`/`Referer`, rate limit e 2FA TOTP opcional).
- Deploy automatizado e endurecido em VPS Ubuntu via GitHub Actions, GHCR, Docker Compose, Caddy (HTTPS automático) e backup diário WAL-safe do SQLite com retenção de 14 dias.

## Explicit Non-Goals (Out of Scope)
- Comentários públicos, curtidas ou engajamento social nos posts.
- Newsletter ou backend de envio de e-mails transacionais.
- Upload local de arquivos/mídia na VPS (imagens de perfil/posts usam URLs HTTPS externas).
- Multi-usuário ou controle de acesso baseado em papéis (RBAC).

## Key Constraints
- **Privacidade:** repositório público — nenhum dado pessoal, credencial, `.env` ou banco `.sqlite` pode ser versionado no Git.
- **Infraestrutura & Custo:** hospedagem *self-hosted* em VPS própria com 100% tecnologias gratuitas e open-source.
- **Governança Git:** alterações na `main` apenas via PR de branches `feature/*` ou `hotfix/*`.
