#!/usr/bin/env bash
set -euo pipefail
umask 077

# Idempotent online WAL-safe SQLite backup script with automatic retention cleanup.
# Usage:
#   bash /opt/landing-page/backup-sqlite.sh
#   RETENTION_DAYS=30 bash /opt/landing-page/backup-sqlite.sh

DEPLOY_DIR="${DEPLOY_DIR:-/opt/landing-page}"
BACKUP_DIR="${BACKUP_DIR:-${DEPLOY_DIR}/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if ! [[ "${RETENTION_DAYS}" =~ ^[0-9]+$ ]] || (( 10#${RETENTION_DAYS} < 1 || 10#${RETENTION_DAYS} > 365 )); then
  echo "Error: RETENTION_DAYS must be an integer between 1 and 365, got '${RETENTION_DAYS}'." >&2
  exit 1
fi
RETENTION_DAYS="$((10#${RETENTION_DAYS}))"

mkdir -p "${BACKUP_DIR}"
chmod 750 "${BACKUP_DIR}"

TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP_OUT="${BACKUP_DIR}/.cms-${TIMESTAMP}.sqlite.gz.tmp"
FINAL_OUT="${BACKUP_DIR}/cms-${TIMESTAMP}.sqlite.gz"

cleanup() {
  rm -f "${TMP_OUT}"
}
trap cleanup EXIT

cd "${DEPLOY_DIR}"

# Create an atomic online snapshot via node:sqlite VACUUM INTO with busy_timeout,
# stream it out without buffering the full DB in RAM, and always remove the container temp file.
docker compose exec -T -e TMPDIR=/tmp api node -e '
  const fs = require("node:fs");
  const { pipeline } = require("node:stream/promises");
  const { DatabaseSync } = require("node:sqlite");
  (async () => {
    const tmpFile = `/tmp/cms-backup-${process.pid}.sqlite`;
    const dbPath = process.env.DB_PATH || "/data/cms.sqlite";
    const db = new DatabaseSync(dbPath);
    try {
      db.exec("PRAGMA busy_timeout = 5000;");
      db.prepare("VACUUM INTO ?").run(tmpFile);
      db.close();
      await pipeline(fs.createReadStream(tmpFile), process.stdout);
    } finally {
      try { db.close(); } catch {}
      fs.rmSync(tmpFile, { force: true });
    }
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
' | gzip -9 > "${TMP_OUT}"

if [[ ! -s "${TMP_OUT}" ]] || ! gzip -t "${TMP_OUT}"; then
  echo "Error: backup archive is empty or corrupt; keeping existing backups intact." >&2
  exit 1
fi

chmod 600 "${TMP_OUT}"
mv "${TMP_OUT}" "${FINAL_OUT}"

# Only prune old backups after the new snapshot succeeded.
find "${BACKUP_DIR}" -maxdepth 1 -type f -name 'cms-*.sqlite.gz' -mtime +"${RETENTION_DAYS}" -delete

echo "Backup completed: ${FINAL_OUT} (retention: ${RETENTION_DAYS} days)"
