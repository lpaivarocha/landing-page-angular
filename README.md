# Developer Landing Page (`leandro-rocha-landing-page`)

Landing page pessoal minimalista (tema dark) construída em **Angular**, com suporte a **3 idiomas** (`fr-CA` padrão, `pt-BR` e `en`), posts sobre desenvolvimento com IA e página "Sobre mim" sem exposição de dados pessoais no código-fonte.

## Privacidade & Configuração Externa
Nenhum dado pessoal (links do LinkedIn/GitHub, bio ou nome exibido) é versionado no repositório.
Todas as informações de perfil são carregadas em tempo de execução a partir de `/config.json` (ignorado no `.gitignore`).

### Desenvolvimento Local
1. Copie `.env.example` para `.env` e preencha seus dados locais (`.env` nunca é commitado):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Gere `public/config.json` a partir do `.env`:
   ```powershell
   npm.cmd run config:generate
   ```
3. Instale dependências e inicie o servidor local:
   ```powershell
   npm.cmd install
   npm.cmd start
   ```

## Testes e Build
```powershell
# Testes do gerador de config
node --test scripts/generate-config.spec.mjs

# Testes unitários Angular (Vitest)
npm.cmd test -- --watch=false

# Build de produção
npm.cmd run build
```

## Deploy na VPS (Docker + Nginx)
Na VPS, passe as variáveis de ambiente (via `--env-file .env` ou Docker Compose). O `docker/entrypoint.sh` gera `/config.json` automaticamente no startup do container sem precisar recompilar a imagem:

```bash
docker build -t landing-page .
docker run -d -p 8080:80 --env-file .env --name landing-page landing-page
```

## Evolução Futura (Banco de Dados na VPS)
Os posts na v1 são servidos via `StaticJsonContentProvider` (`public/content/posts.json`) atrás do contrato `CONTENT_PROVIDER` (`src/app/core/ports/content-provider.port.ts`). Para conectar um banco de dados/API na VPS no futuro, basta criar um novo adapter que implemente `ContentProvider` e registrá-lo em `src/app/app.config.ts`.

## Governança Git
Em novos clones, ative os hooks locais que bloqueiam commits/pushes diretos na `main`:
```powershell
git config core.hooksPath .githooks
```
Trabalhe sempre em branches `feature/<slug>` ou `hotfix/<slug>` e abra Pull Request para a `main`.
