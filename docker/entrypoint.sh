#!/bin/sh
set -eu

trim() {
  printf '%s' "${1:-}" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//'
}

sanitize_url() {
  val="$(trim "${1:-}")"
  if printf '%s' "$val" | grep -Eq '^https?://[^[:space:]]+$'; then
    printf '%s' "$val"
  else
    printf ''
  fi
}

DISPLAY_NAME="$(trim "${APP_DISPLAY_NAME:-}")"
ROLE_FR="$(trim "${APP_ROLE_FR_CA:-}")"
ROLE_PT="$(trim "${APP_ROLE_PT_BR:-}")"
ROLE_EN="$(trim "${APP_ROLE_EN:-}")"
BIO_FR="$(trim "${APP_BIO_FR_CA:-}")"
BIO_PT="$(trim "${APP_BIO_PT_BR:-}")"
BIO_EN="$(trim "${APP_BIO_EN:-}")"
LINKEDIN_SAFE="$(sanitize_url "${APP_LINKEDIN_URL:-}")"
GITHUB_SAFE="$(sanitize_url "${APP_GITHUB_URL:-}")"

jq -n \
  --arg displayName "$DISPLAY_NAME" \
  --arg roleFr "$ROLE_FR" \
  --arg rolePt "$ROLE_PT" \
  --arg roleEn "$ROLE_EN" \
  --arg bioFr "$BIO_FR" \
  --arg bioPt "$BIO_PT" \
  --arg bioEn "$BIO_EN" \
  --arg linkedin "$LINKEDIN_SAFE" \
  --arg github "$GITHUB_SAFE" \
  '{
    displayName: $displayName,
    role: { "fr-CA": $roleFr, "pt-BR": $rolePt, "en": $roleEn },
    bio: { "fr-CA": $bioFr, "pt-BR": $bioPt, "en": $bioEn },
    socialLinks: (
      {}
      + (if $linkedin != "" then { linkedin: $linkedin } else {} end)
      + (if $github != "" then { github: $github } else {} end)
    )
  }' > /usr/share/nginx/html/config.json

exec "$@"
