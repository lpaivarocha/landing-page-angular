# Project Overview

- **Project Name:** `landing-page-angular`
- **Last Updated:** `2026-12-18`

## Vision & Objective
Oferecer uma landing page pessoal e *dev log* minimalista *full-stack*, *self-hosted* e 100% open-source para um desenvolvedor publicar descobertas sobre desenvolvimento com IA e apresentar seu perfil profissional (bio em Markdown, foto, LinkedIn e GitHub), hospedada em VPS própria sem expor dados pessoais ou credenciais no repositório público.

## Target Users / Personas
- **Visitantes / Desenvolvedores:** leem posts técnicos sobre desenvolvimento com IA em seu idioma preferido (`pt-BR`, `en` ou `fr-CA`) e com tema adaptativo (`system` / `dark` / `light`).
- **Recrutadores / Parceiros:** conhecem o perfil profissional do autor e acessam rapidamente LinkedIn e GitHub.
- **Autor (Desenvolvedor):** gerencia posts (`draft`/`published`) em Markdown e dados do perfil diretamente pelo painel `/admin` protegido por autenticação com 2FA TOTP opcional.

## Core Capabilities (In Scope)
- Listagem e leitura de posts em Markdown sanitizado contra XSS nos 3 idiomas (`pt-BR`, `en`, `fr-CA`) com detecção automática pelo navegador e fallback `en`.
- Página `/about` com foto de perfil, bio em Markdown sanitizado e links sociais (LinkedIn e GitHub).
- Tema minimalista adaptativo (`system` / `dark` / `light`) compatível com CSP estrita.
- CMS próprio (`api/` em Fastify + `node:sqlite`) e painel `/admin` *lazy-loaded* para gestão de posts e perfil sem necessidade de redeploy.
- Autenticação single-user endurecida (`scrypt` assíncrono, cookie `HttpOnly; SameSite=Strict`, revogação server-side `jti`, CSRF `Origin`, rate limit e 2FA TOTP opcional).
- Deploy automatizado em VPS Ubuntu via GitHub Actions, GHCR, Docker Compose e Caddy (HTTPS automático).

## Explicit Non-Goals (Out of Scope)
- Comentários públicos, curtidas ou engajamento social nos posts.
- Newsletter ou backend de envio de e-mails transacionais.
- Upload local de arquivos/mídia na VPS (imagens de perfil/posts usam URLs HTTPS externas).
- Multi-usuário ou controle de acesso baseado em papéis (RBAC).

## Key Constraints
- **Privacidade:** repositório público — nenhum dado pessoal, credencial, `.env` ou banco `.sqlite` pode ser versionado no Git.
- **Infraestrutura & Custo:** hospedagem *self-hosted* em VPS própria com 100% tecnologias gratuitas e open-source.
- **Governança Git:** alterações na `main` apenas via PR de branches `feature/*` ou `hotfix/*`.
