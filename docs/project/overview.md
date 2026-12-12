# Project Overview

- **Project Name:** `leandro-rocha-landing-page`
- **Last Updated:** `2026-12-12`

## Vision & Objective
Oferecer uma landing page pessoal simples, rápida e minimalista (tema dark) para um desenvolvedor publicar suas descobertas sobre desenvolvimento com IA e apresentar seu perfil profissional (LinkedIn e GitHub), deployada em VPS própria, sem expor informações pessoais no código-fonte público e arquitetada para evoluir facilmente para uma fonte de dados em banco de dados na VPS.

## Target Users / Personas
- **Visitantes / Desenvolvedores:** interessados em ler posts práticos sobre desenvolvimento com IA no idioma preferido (`pt-BR`, `en` ou `fr-CA`).
- **Recrutadores / Parceiros:** interessados em conhecer o perfil do desenvolvedor e acessar rapidamente seu LinkedIn e GitHub.
- **Autor (Desenvolvedor):** publica novos posts com facilidade e controla seus dados pessoais exclusivamente via configuração na VPS / variáveis de ambiente.

## Core Capabilities (In Scope)
- Listagem e leitura de posts sobre desenvolvimento com IA.
- Página "Sobre mim" com apresentação e links para LinkedIn e GitHub.
- Suporte a 3 idiomas: Português Brasil (`pt-BR`), Inglês (`en`) e Francês Canadense (`fr-CA`).
- Visual minimalista dark e responsivo.
- Configuração externa de dados pessoais via `.env` (VPS / GitHub Secrets/Variables).
- Camada de abstração de conteúdo preparada para futura integração com banco de dados na VPS.

## Explicit Non-Goals (Out of Scope)
- CMS web completo ou autenticação administrativa na v1.
- Integração direta com banco de dados na v1 (apenas a abstração fica pronta).
- Comentários, newsletter, formulários com backend de e-mail ou tema claro.

## Key Constraints
- **Privacidade:** repositório será tornado público no futuro — nenhum dado pessoal sensível pode existir hardcoded no código ou histórico Git.
- **Infraestrutura:** hospedagem em VPS própria.
- **Governança Git:** alterações na `main` apenas via PR de branches `feature/*` ou `hotfix/*`.
