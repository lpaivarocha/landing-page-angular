#!/usr/bin/env bash
set -euo pipefail

# Idempotent bootstrap script for a fresh Ubuntu VPS (22.04 / 24.04 / 26.04 LTS).
# Usage:
#   sudo bash deploy/vps-bootstrap.sh
#   sudo DEPLOY_SSH_PUBKEY="ssh-ed25519 AAAA..." bash deploy/vps-bootstrap.sh

if [[ "${EUID}" -ne 0 ]]; then
  echo "Error: run this script as root or with sudo." >&2
  exit 1
fi

DEPLOY_USER="${DEPLOY_USER:-deploy}"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/landing-page}"
SSH_PORT="${SSH_PORT:-22}"
DEPLOY_SSH_PUBKEY="${DEPLOY_SSH_PUBKEY:-}"

if ! [[ "${SSH_PORT}" =~ ^[0-9]+$ ]] || (( SSH_PORT < 1 || SSH_PORT > 65535 )); then
  echo "Error: SSH_PORT must be a valid TCP port (1-65535), got '${SSH_PORT}'." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo "==> Updating apt index and installing base packages..."
apt-get update -y
apt-get install -y --no-install-recommends \
  ca-certificates \
  curl \
  gnupg \
  ufw

ensure_docker_repo() {
  install -m 0755 -d /etc/apt/keyrings
  if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
  fi

  # shellcheck disable=SC1091
  . /etc/os-release
  CODENAME="${UBUNTU_CODENAME:-${VERSION_CODENAME}}"
  ARCH="$(dpkg --print-architecture)"
  cat <<EOF >/etc/apt/sources.list.d/docker.list
deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${CODENAME} stable
EOF
  apt-get update -y
}

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker Engine and Docker Compose plugin..."
  ensure_docker_repo
  apt-get install -y --no-install-recommends \
    docker-ce \
    docker-ce-cli \
    containerd.io \
    docker-buildx-plugin \
    docker-compose-plugin
elif ! docker compose version >/dev/null 2>&1; then
  echo "==> Docker found without Compose plugin; installing docker-compose-plugin..."
  ensure_docker_repo
  apt-get install -y --no-install-recommends docker-compose-plugin
else
  echo "==> Docker Engine and Docker Compose plugin already installed."
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Error: 'docker compose' is still unavailable after installation." >&2
  exit 1
fi

if [[ ! -f /etc/docker/daemon.json ]]; then
  echo "==> Configuring default Docker log rotation (/etc/docker/daemon.json)..."
  install -d -m 0755 /etc/docker
  cat <<'EOF' >/etc/docker/daemon.json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
EOF
  if systemctl is-active --quiet docker; then
    systemctl restart docker
  fi
fi

systemctl enable --now docker

echo "==> Configuring UFW firewall (SSH ${SSH_PORT}, HTTP 80, HTTPS 443)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow "${SSH_PORT}/tcp"
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> Ensuring least-privilege user '${DEPLOY_USER}' exists in 'docker' group..."
if ! id -u "${DEPLOY_USER}" >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash "${DEPLOY_USER}"
fi
usermod -aG docker "${DEPLOY_USER}"

echo "==> Preparing deployment directory '${DEPLOY_DIR}'..."
install -d -m 0750 -o "${DEPLOY_USER}" -g "${DEPLOY_USER}" "${DEPLOY_DIR}"
install -d -m 0750 -o "${DEPLOY_USER}" -g "${DEPLOY_USER}" "${DEPLOY_DIR}/backups"

echo "==> Configuring daily SQLite backup cron (/etc/cron.d/landing-page-backup)..."
cat <<EOF >/etc/cron.d/landing-page-backup
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
15 3 * * * ${DEPLOY_USER} [ -x ${DEPLOY_DIR}/backup-sqlite.sh ] && DEPLOY_DIR=${DEPLOY_DIR} ${DEPLOY_DIR}/backup-sqlite.sh >> ${DEPLOY_DIR}/backups/backup.log 2>&1
EOF
chmod 0644 /etc/cron.d/landing-page-backup

echo "==> Preparing SSH directory for '${DEPLOY_USER}'..."
DEPLOY_HOME="$(getent passwd "${DEPLOY_USER}" | cut -d: -f6)"
install -d -m 0700 -o "${DEPLOY_USER}" -g "${DEPLOY_USER}" "${DEPLOY_HOME}/.ssh"
AUTH_KEYS="${DEPLOY_HOME}/.ssh/authorized_keys"
touch "${AUTH_KEYS}"
chown "${DEPLOY_USER}:${DEPLOY_USER}" "${AUTH_KEYS}"
chmod 0600 "${AUTH_KEYS}"

if [[ -n "${DEPLOY_SSH_PUBKEY}" ]]; then
  CLEAN_PUBKEY="$(printf '%s' "${DEPLOY_SSH_PUBKEY}" | tr -d '\r')"
  if [[ "${CLEAN_PUBKEY}" == *$'\n'* ]]; then
    echo "Error: DEPLOY_SSH_PUBKEY must be a single-line public key." >&2
    exit 1
  fi
  if ! grep -qxF "${CLEAN_PUBKEY}" "${AUTH_KEYS}"; then
    printf '%s\n' "${CLEAN_PUBKEY}" >> "${AUTH_KEYS}"
    echo "==> Added DEPLOY_SSH_PUBKEY to ${AUTH_KEYS}."
  else
    echo "==> DEPLOY_SSH_PUBKEY already present in ${AUTH_KEYS}."
  fi
fi

echo "==> Bootstrap completed successfully."
echo "Next steps:"
echo "  1. Ensure your GitHub Actions deploy public key is in ${AUTH_KEYS}."
echo "  2. Point your domain DNS A records (@ and www) to this VPS."
echo "  3. Configure GitHub Environment 'production' secrets/variables and run the deploy workflow."
