# Guia de Deploy em VPS Ubuntu (GitHub Actions + GHCR + Caddy)

Este guia descreve o setup inicial (feito uma única vez) de uma VPS Ubuntu vazia para receber deploys automáticos via `.github/workflows/deploy.yml` com HTTPS automático (Let's Encrypt via Caddy).

> **Privacidade:** Todos os exemplos abaixo usam placeholders (`example.com` e IP de documentação `203.0.113.10`). Nunca versione dados pessoais, IPs reais ou segredos neste repositório.

---

## 1. Configurar DNS do Domínio
No painel do seu provedor de DNS, crie dois registros do tipo `A` apontando para o IP público da sua VPS (ex.: `203.0.113.10`):

| Tipo | Host / Nome | Valor | TTL |
| :--- | :--- | :--- | :--- |
| `A` | `@` | `<IP_DA_VPS>` | Automático / 300s |
| `A` | `www` | `<IP_DA_VPS>` | Automático / 300s |

> Aguarde a propagação do DNS antes do primeiro deploy para que o Caddy consiga emitir o certificado TLS Let's Encrypt na primeira tentativa.

---

## 2. Gerar Chave SSH Dedicada ao GitHub Actions
Na sua máquina local (sem sobrescrever sua chave pessoal), gere um par de chaves ED25519 exclusivo para o pipeline (sem passphrase):

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/landing_page_deploy_ed25519 -N ""
```

- **Chave pública (`~/.ssh/landing_page_deploy_ed25519.pub`):** será instalada na VPS no passo 3.
- **Chave privada (`~/.ssh/landing_page_deploy_ed25519`):** será cadastrada no secret `VPS_SSH_KEY` no passo 4.

---

## 3. Rodar o Bootstrap na VPS Ubuntu Vazia (Uma Única Vez)
Copie o script `deploy/vps-bootstrap.sh` para a VPS e execute-o com `sudo`, informando a chave pública gerada no passo 2:

```bash
scp deploy/vps-bootstrap.sh <SEU_USUARIO_VPS>@<IP_DA_VPS>:/tmp/vps-bootstrap.sh
PUBKEY="$(cat ~/.ssh/landing_page_deploy_ed25519.pub)"
ssh -t <SEU_USUARIO_VPS>@<IP_DA_VPS> \
  "sudo DEPLOY_SSH_PUBKEY=\"${PUBKEY}\" bash /tmp/vps-bootstrap.sh; rm -f /tmp/vps-bootstrap.sh"
```

O que o script faz (de forma idempotente):
1. Instala **Docker Engine** e **Docker Compose plugin** e configura rotação padrão de logs em `/etc/docker/daemon.json` (`10m` × `3` arquivos, se o arquivo ainda não existir).
2. Configura o firewall **UFW** permitindo apenas SSH (`22/tcp`), HTTP (`80/tcp`) e HTTPS (`443/tcp` e `443/udp`).
3. Cria o usuário de menor privilégio **`deploy`** no grupo `docker`, os diretórios `/opt/landing-page` e `/opt/landing-page/backups` (`chmod 750`) e o cron diário `/etc/cron.d/landing-page-backup` (`03:15`).
4. Registra a chave pública do GitHub Actions em `/home/deploy/.ssh/authorized_keys` (`chmod 600`).

*(Obrigatório)* Capture a assinatura SSH da VPS para cadastrar em `VPS_SSH_KNOWN_HOSTS`:

```bash
ssh-keyscan -p 22 -H <IP_DA_VPS>
```

---

## 4. Configurar GitHub Environment `production`
No repositório do GitHub, acesse **Settings → Environments → New environment** e crie o ambiente **`production`**.

Cadastre as configurações obrigatórias no ambiente `production` *(marcadas como **Secret** ou **Variable** conforme aceito em `.github/workflows/deploy.yml`)*:

| Nome | Tipo recomendado | Exemplo / Descrição |
| :--- | :--- | :--- |
| `VPS_HOST` | `Secret` | `203.0.113.10` (IP ou hostname da VPS) |
| `VPS_USER` | `Secret` ou `Variable` | `deploy` |
| `VPS_SSH_KEY` | `Secret` | Conteúdo completo da chave privada `~/.ssh/landing_page_deploy_ed25519` |
| `VPS_SSH_KNOWN_HOSTS` | `Secret` ou `Variable` | Saída do `ssh-keyscan -p 22 -H <IP_DA_VPS>` para pinning estrito de host key |
| `APP_DOMAIN` | `Variable` ou `Secret` | `example.com` (domínio raiz sem `https://` e sem `www.`) |
| `ADMIN_USERNAME` | `Secret` ou `Variable` | Nome de usuário para login em `/admin/login` |
| `ADMIN_PASSWORD_HASH` | `Secret` | Hash `scrypt` gerado localmente com `npm --prefix api run hash-password` |
| `SESSION_SECRET` | `Secret` | Segredo aleatório com no mínimo 32 caracteres (ex.: `openssl rand -hex 32`) |

> Os dados do Perfil ("Sobre mim"), os posts e os projetos em Markdown são editados diretamente no painel `/admin` e persistidos no volume SQLite (`api_data:/data/cms.sqlite`) — não precisam mais ser cadastrados no GitHub.

**Opcionais** (em Secrets ou Variables do ambiente `production`):
- `VPS_PORT`: porta SSH customizada (padrão: `22`).
- `ADMIN_TOTP_SECRET` *(Secret)*: ativa autenticação em dois fatores (2FA / TOTP RFC 6238) no login do `/admin`. Gere localmente com `npm --prefix api run generate-totp`, cadastre a URI `otpauth://...` no seu app autenticador (Google Authenticator, Authy, 1Password, Bitwarden) e salve a chave Base32 neste Secret. Para desativar ou rotacionar, remova/atualize o Secret e dispare o deploy.
- `UMAMI_WEBSITE_ID` *(Variable ou Secret)*: UUID do site cadastrado no Umami (`analytics.<APP_DOMAIN>`, que requer registro DNS `A` para `analytics` e o container `umami:3000` na rede externa `web_proxy`). Quando configurado, a API expõe automaticamente `analytics` em `/api/profile` usando `https://analytics.<APP_DOMAIN>/script.js`.
- `UMAMI_SCRIPT_URL` *(Variable ou Secret, requer `UMAMI_WEBSITE_ID`)*: sobrescreve a URL `https://` do script Umami (desde que a origem também esteja liberada na CSP do `Caddyfile`).

---

## 5. Executar e Validar o Deploy
- **Automático:** faça merge de um PR na branch `main` (alterações apenas em `docs/`, arquivos `*.md`, hooks ou arquivos locais de dev são ignoradas via `paths-ignore` no `push`, evitando rebuild/deploy desnecessário na VPS).
- **Manual:** vá em **Actions → CI & Deploy to VPS → Run workflow**.

O workflow executará automaticamente:
1. `verify`: testes e build da API (`api/`) + testes Angular + testes de contrato do deploy + build Angular (roda em todos os PRs e pushes elegíveis).
2. `build-and-push`: build Docker multi-stage e push no `ghcr.io` das imagens `app` e `api`.
3. `deploy`: envia `docker-compose.yml`, `Caddyfile`, `backup-sqlite.sh` (`chmod 750`), `.env` e `.api.env` (`chmod 600`) para `/opt/landing-page`, sobe os containers endurecidos (`app`, `api`, `caddy`) com `no-new-privileges`, `cap_drop: ALL` (`NET_BIND_SERVICE` no `caddy`), `read_only`/`tmpfs` em `app`/`api`, limites de memória/PIDs e rotação de logs (`10m` × `3`), limpa imagens sem uso com mais de 7 dias (`docker image prune -af --filter "until=168h"`) e valida `https://<APP_DOMAIN>/api/health`.

### Comandos úteis de diagnóstico e backup SQLite na VPS
O script `/opt/landing-page/backup-sqlite.sh` é executado automaticamente pelo cron diário (`/etc/cron.d/landing-page-backup` às `03:15`) usando `VACUUM INTO` (WAL-safe, com `PRAGMA busy_timeout = 5000`), compactado com `gzip` (`chmod 600`) em `/opt/landing-page/backups/` e com limpeza automática de arquivos mais antigos que `RETENTION_DAYS` (padrão `14` dias) somente após sucesso do novo backup.

```bash
cd /opt/landing-page
docker compose ps
docker compose logs --tail=50 caddy api app

# Executar backup sob demanda e listar snapshots
sudo -u deploy bash /opt/landing-page/backup-sqlite.sh
sudo -u deploy ls -lh /opt/landing-page/backups
```
