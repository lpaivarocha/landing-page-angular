import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

function readProjectFile(relativePath) {
  const fullPath = resolve(ROOT, relativePath);
  assert.equal(existsSync(fullPath), true, `Expected file to exist: ${relativePath}`);
  return readFileSync(fullPath, 'utf8');
}

function extractYamlBlock(yamlContent, headerRegex) {
  const match = headerRegex.exec(yamlContent);
  assert.ok(match, `Expected YAML block matching ${headerRegex}`);
  const startIndex = match.index + match[0].length;
  const rest = yamlContent.slice(startIndex);
  const nextSibling = rest.search(/^\s{2}[a-z0-9_-]+:\s*$/m);
  return nextSibling === -1 ? rest : rest.slice(0, nextSibling);
}

describe('AC-01 / AC-08: GitHub Actions CI & VPS Deploy workflow', () => {
  it('defines valid indentation, triggers, concurrency, and verify -> build-and-push -> deploy jobs for app and api', () => {
    const workflow = readProjectFile('.github/workflows/deploy.yml');

    assert.equal(workflow.includes('\t'), false, 'YAML workflow must not contain tab characters');
    assert.match(workflow, /^\s*push:\s*$/m);
    assert.match(workflow, /^\s*pull_request:\s*$/m);
    assert.match(workflow, /^\s*workflow_dispatch:\s*$/m);

    const pushBlock = extractYamlBlock(workflow, /^\s{2}push:\s*$/m);
    assert.match(pushBlock, /^\s{4}paths-ignore:\s*$/m);
    for (const ignoredPath of [
      'docs/**',
      '**/*.md',
      '.githooks/**',
      '.gitignore',
      '.gitattributes',
      'deploy/.env.example',
      'deploy/vps-bootstrap.sh',
      'proxy.conf.json',
      '.github/workflows/pr-branch-check.yml',
    ]) {
      assert.equal(
        pushBlock.includes(`'${ignoredPath}'`),
        true,
        `push.paths-ignore must include '${ignoredPath}'`,
      );
    }
    assert.doesNotMatch(
      pushBlock,
      /^\s*-\s*['"]?\.env\.example['"]?\s*$/m,
      'push.paths-ignore must not keep removed root .env.example',
    );

    const prBlock = extractYamlBlock(workflow, /^\s{2}pull_request:\s*$/m);
    assert.doesNotMatch(
      prBlock,
      /paths-ignore:/,
      'pull_request trigger must keep running verify even on docs-only PRs',
    );

    const verifyBlock = extractYamlBlock(workflow, /^\s{2}verify:\s*$/m);
    assert.match(verifyBlock, /npm ci/);
    assert.match(verifyBlock, /npm --prefix api ci/);
    assert.match(verifyBlock, /npm --prefix api test/);
    assert.match(verifyBlock, /npm --prefix api run build/);
    assert.match(verifyBlock, /npm test -- --watch=false/);
    assert.doesNotMatch(verifyBlock, /generate-config\.spec\.mjs/);
    assert.match(verifyBlock, /node --test scripts\/deploy-config\.spec\.mjs/);
    assert.match(verifyBlock, /npm run build/);

    const buildBlock = extractYamlBlock(workflow, /^\s{2}build-and-push:\s*$/m);
    assert.match(buildBlock, /needs:\s*verify/);
    assert.match(buildBlock, /github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
    assert.match(buildBlock, /packages:\s*write/);
    assert.match(buildBlock, /ghcr\.io/);
    assert.match(buildBlock, /file:\s*\.\/Dockerfile/);
    assert.match(buildBlock, /file:\s*\.\/api\/Dockerfile/);

    const deployBlock = extractYamlBlock(workflow, /^\s{2}deploy:\s*$/m);
    assert.match(deployBlock, /needs:\s*build-and-push/);
    assert.match(deployBlock, /github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/);
    assert.match(deployBlock, /environment:\s*production/);
    assert.match(deployBlock, /group:\s*deploy-production/);
    assert.match(deployBlock, /cancel-in-progress:\s*false/);
  });

  it('validates secrets/formats, sanitizes CRLF, renders .env securely, and verifies /api/health', () => {
    const workflow = readProjectFile('.github/workflows/deploy.yml');
    const deployBlock = extractYamlBlock(workflow, /^\s{2}deploy:\s*$/m);

    for (const requiredVar of [
      'VPS_HOST',
      'VPS_USER',
      'VPS_SSH_KEY',
      'VPS_SSH_KNOWN_HOSTS',
      'APP_DOMAIN',
      'API_IMAGE_REF',
      'ADMIN_USERNAME',
      'ADMIN_PASSWORD_HASH',
      'SESSION_SECRET',
    ]) {
      assert.match(deployBlock, new RegExp(requiredVar), `Deploy job must reference ${requiredVar}`);
    }

    assert.match(
      deployBlock,
      /for var_name in[^\n]*VPS_SSH_KNOWN_HOSTS/,
      'VPS_SSH_KNOWN_HOSTS must be validated as a required deployment variable',
    );
    assert.doesNotMatch(
      deployBlock,
      /ssh-keyscan/,
      'Deploy workflow must not fall back to TOFU ssh-keyscan',
    );
    assert.match(deployBlock, /http:\/\/127\.0\.0\.1:8080\//);

    assert.match(deployBlock, /tr -d '\\r'/);
    assert.match(deployBlock, /\[\[ ! -s "\$\{HOME\}\/\.ssh\/known_hosts" \]\]/);
    assert.match(deployBlock, /chmod 600/);
    assert.match(deployBlock, /\.deploy\.api\.env/);
    assert.match(deployBlock, /\/opt\/landing-page\/\.api\.env/);
    assert.match(deployBlock, /trap on_exit EXIT/);
    assert.match(deployBlock, /docker network inspect web_proxy/);
    assert.match(deployBlock, /docker network create web_proxy/);
    assert.match(deployBlock, /UMAMI_WEBSITE_ID/);
    assert.match(deployBlock, /UMAMI_SCRIPT_URL/);
    assert.match(deployBlock, /https:\/\/analytics\.\$\{appDomain\}\/script\.js/);
    assert.match(deployBlock, /docker compose pull <\/dev\/null/);
    assert.match(deployBlock, /docker compose up -d --remove-orphans <\/dev\/null/);
    assert.match(deployBlock, /docker compose exec -T caddy caddy reload --config \/etc\/caddy\/Caddyfile <\/dev\/null/);
    assert.match(deployBlock, /docker image prune -af --filter "until=168h" <\/dev\/null/);
    assert.match(deployBlock, /https:\/\/\$\{APP_DOMAIN\}\/api\/health.*grep -q '"status":"ok"'/);
    assert.match(deployBlock, /curl -fsS --max-time 10 -o \/dev\/null "https:\/\/\$\{APP_DOMAIN\}\/"/);
  });
});

describe('AC-02 / AC-08: Production Docker Compose & Caddy reverse proxy stack', () => {
  it('isolates app and api on internal network with SQLite volume and exposes only ports 80 and 443 via Caddy', () => {
    const compose = readProjectFile('deploy/docker-compose.yml');

    assert.equal(compose.includes('\t'), false, 'docker-compose.yml must not contain tab characters');
    assert.match(compose, /^x-logging:\s+&default-logging\s*$/m);
    assert.match(compose, /driver:\s*json-file/);
    assert.match(compose, /max-size:\s*"10m"/);
    assert.match(compose, /max-file:\s*"3"/);

    const appBlock = extractYamlBlock(compose, /^\s{2}app:\s*$/m);
    assert.match(appBlock, /image:\s*\$\{IMAGE_REF:\?/);
    assert.match(appBlock, /logging:\s*\*default-logging/);
    assert.match(appBlock, /http:\/\/127\.0\.0\.1:8080\//);
    assert.doesNotMatch(appBlock, /env_file:/, 'app service must not mount API secrets via env_file');
    assert.match(appBlock, /networks:\s*\n\s*-\s*internal/);
    assert.doesNotMatch(appBlock, /^\s+ports:/m, 'app service must not publish host ports');

    const apiBlock = extractYamlBlock(compose, /^\s{2}api:\s*$/m);
    assert.match(apiBlock, /image:\s*\$\{API_IMAGE_REF:\?/);
    assert.match(apiBlock, /logging:\s*\*default-logging/);
    assert.match(apiBlock, /env_file:\s*\n\s*-\s*\.api\.env/);
    assert.match(apiBlock, /api_data:\/data/);
    assert.match(apiBlock, /\/api\/health/);
    assert.match(apiBlock, /networks:\s*\n\s*-\s*internal/);
    assert.doesNotMatch(apiBlock, /^\s+ports:/m, 'api service must not publish host ports');

    const caddyBlock = extractYamlBlock(compose, /^\s{2}caddy:\s*$/m);
    assert.match(caddyBlock, /image:\s*caddy:2-alpine/);
    assert.match(caddyBlock, /logging:\s*\*default-logging/);
    assert.match(caddyBlock, /condition:\s*service_healthy/);
    assert.match(caddyBlock, /"80:80"/);
    assert.match(caddyBlock, /"443:443"/);
    assert.match(caddyBlock, /caddy_data:\/data/);
    assert.match(caddyBlock, /caddy_config:\/config/);
    assert.match(caddyBlock, /networks:\s*\n\s*-\s*internal\s*\n\s*-\s*web_proxy/);
    assert.match(compose, /web_proxy:\s*\n\s*external:\s*true/);
  });

  it('configures parameterized HTTPS domain, www redirect, /api/* and /* reverse proxy, and security headers in Caddyfile', () => {
    const caddyfile = readProjectFile('deploy/Caddyfile');

    assert.match(caddyfile, /www\.\{\$APP_DOMAIN\}/);
    assert.match(caddyfile, /redir\s+https:\/\/\{\$APP_DOMAIN\}\{uri\}\s+permanent/);
    assert.match(caddyfile, /^analytics\.\{\$APP_DOMAIN\}\s*\{/m);
    assert.match(caddyfile, /reverse_proxy\s+umami:3000/);
    assert.match(caddyfile, /^\{\$APP_DOMAIN\}\s*\{/m);
    assert.match(caddyfile, /handle\s+\/robots\.txt/);
    assert.match(caddyfile, /rewrite\s+\*\s+\/api\/seo\/robots\.txt/);
    assert.match(caddyfile, /handle\s+\/sitemap\.xml/);
    assert.match(caddyfile, /rewrite\s+\*\s+\/api\/seo\/sitemap\.xml/);
    assert.match(caddyfile, /@social_bots/);
    assert.match(caddyfile, /method\s+GET\s+HEAD/);
    assert.match(caddyfile, /header_regexp\s+User-Agent/);
    assert.match(caddyfile, /rewrite\s+\*\s+\/api\/seo\/meta\?path=\{http\.request\.uri\.path_escaped\}/);
    assert.match(caddyfile, /handle\s+\/api\/\*/);
    assert.match(caddyfile, /reverse_proxy\s+api:3000/);
    assert.match(caddyfile, /reverse_proxy\s+app:8080/);
    assert.match(caddyfile, /Strict-Transport-Security/);
    assert.match(caddyfile, /X-Content-Type-Options\s+"nosniff"/);
    assert.match(caddyfile, /X-Frame-Options\s+"DENY"/);
    assert.match(caddyfile, /Referrer-Policy/);
    assert.match(caddyfile, /Content-Security-Policy\s+"[^"]*default-src 'self'[^"]*"/);
    assert.match(caddyfile, /Content-Security-Policy\s+"[^"]*script-src 'self' https:\/\/analytics\.\{\$APP_DOMAIN\}[^"]*"/);
    assert.match(caddyfile, /Content-Security-Policy\s+"[^"]*connect-src 'self' https:\/\/analytics\.\{\$APP_DOMAIN\}[^"]*"/);
    assert.match(caddyfile, /Content-Security-Policy\s+"[^"]*object-src 'none'[^"]*"/);
    assert.match(caddyfile, /Content-Security-Policy\s+"[^"]*frame-ancestors 'none'[^"]*"/);
    assert.match(caddyfile, /Content-Security-Policy\s+"[^"]*base-uri 'self'[^"]*"/);
    assert.match(caddyfile, /Permissions-Policy/);
    const adminHeaderMatch = /header\s+\/admin\*\s*\{([^}]*)\}/.exec(caddyfile);
    assert.ok(adminHeaderMatch, 'Caddyfile must define a header /admin* block');
    const adminHeaderBlock = adminHeaderMatch[1];
    assert.match(adminHeaderBlock, /\bdefer\b/);
    assert.match(adminHeaderBlock, /X-Robots-Tag\s+"noindex, nofollow"/);
    assert.match(adminHeaderBlock, /Cache-Control\s+"no-store, max-age=0"/);

    const angularConfig = JSON.parse(readProjectFile('angular.json'));
    const prodStylesOpt =
      angularConfig?.projects?.['landing-page-angular']?.architect?.build?.configurations
        ?.production?.optimization?.styles;
    assert.equal(
      prodStylesOpt?.inlineCritical,
      false,
      'Production build must disable inlineCritical CSS so Beasties does not inject inline <script> blocked by CSP script-src self',
    );
  });

  it('AC-06: hardens frontend Dockerfile with nginx-unprivileged on port 8080 without jq or legacy entrypoint.sh', () => {
    const dockerfile = readProjectFile('Dockerfile');
    const nginxConf = readProjectFile('docker/nginx.conf');

    assert.match(dockerfile, /FROM\s+nginxinc\/nginx-unprivileged:1\.27-alpine/);
    assert.match(dockerfile, /EXPOSE\s+8080/);
    assert.doesNotMatch(dockerfile, /\bjq\b/, 'Frontend Dockerfile must not install jq');
    assert.doesNotMatch(dockerfile, /entrypoint\.sh/, 'Frontend Dockerfile must not use legacy entrypoint.sh');
    assert.doesNotMatch(dockerfile, /config\.json/, 'Frontend Dockerfile must not reference legacy config.json');
    assert.equal(
      existsSync(resolve(ROOT, 'docker/entrypoint.sh')),
      false,
      'Legacy docker/entrypoint.sh must be removed',
    );

    assert.match(nginxConf, /listen\s+8080;/);
    assert.match(nginxConf, /server_tokens\s+off;/);
    assert.match(nginxConf, /location = \/index\.html[\s\S]*?Cache-Control\s+"no-cache"/);
    assert.match(nginxConf, /main\|chunk\|polyfills\|styles[\s\S]*?immutable/);
    assert.doesNotMatch(nginxConf, /\/config\.json/, 'nginx.conf must not keep legacy /config.json route');

    const apiDockerfile = readProjectFile('api/Dockerfile');
    assert.match(apiDockerfile, /chown -R node:node \/data\b/);
    assert.doesNotMatch(apiDockerfile, /chown -R node:node \/data \/app/, 'api/Dockerfile must keep /app owned by root');

    const compose = readProjectFile('deploy/docker-compose.yml');
    const appBlock = compose.split(/\n  api:/)[0];
    const apiBlock = compose.split(/\n  api:/)[1]?.split(/\n  caddy:/)[0] ?? '';
    const caddyBlock = compose.split(/\n  caddy:/)[1] ?? '';

    for (const [name, block] of [
      ['app', appBlock],
      ['api', apiBlock],
      ['caddy', caddyBlock],
    ]) {
      assert.match(block, /no-new-privileges:true/, `${name} must set no-new-privileges:true`);
      assert.match(block, /cap_drop:/, `${name} must drop capabilities`);
      assert.match(block, /mem_limit:/, `${name} must set mem_limit`);
      assert.match(block, /pids_limit:/, `${name} must set pids_limit`);
    }
    for (const [name, block] of [
      ['app', appBlock],
      ['api', apiBlock],
    ]) {
      assert.match(block, /read_only:\s*true/, `${name} must set read_only: true`);
      assert.match(block, /tmpfs:/, `${name} must configure tmpfs`);
    }
    assert.match(apiBlock, /APP_DOMAIN:\s*\$\{APP_DOMAIN:\?APP_DOMAIN is required\}/);
    assert.match(caddyBlock, /APP_DOMAIN:\s*\$\{APP_DOMAIN:\?APP_DOMAIN is required\}/);

    const workflow = readProjectFile('.github/workflows/deploy.yml');
    assert.equal(
      (workflow.match(/^\s+timeout-minutes:\s*\d+\s*$/gm) ?? []).length >= 3,
      true,
      'deploy.yml must set timeout-minutes on verify, build-and-push, and deploy jobs',
    );
    assert.doesNotMatch(workflow, /docker compose logs --tail=50/, 'deploy.yml must not dump raw production container logs into CI output');
    assert.match(workflow, /deploy\/backup-sqlite\.sh/);
    assert.match(workflow, /chmod 750 \/opt\/landing-page\/backup-sqlite\.sh/);
    assert.match(workflow, /UMAMI_SCRIPT_URL.*=~ \^https:\/\//);
    assert.match(workflow, /GHCR_ACTOR.*=~ \^\[A-Za-z0-9-\]\+\$/);
  });

  it('AC-04: removes legacy v1 static config/content artifacts and orphan scripts', () => {
    const removedPaths = [
      '.env.example',
      'scripts/generate-config.mjs',
      'scripts/generate-config.spec.mjs',
      'public/config.example.json',
      'public/content/posts.json',
      'src/app/core/adapters/static-json-content.provider.ts',
      'src/app/core/adapters/static-json-content.provider.spec.ts',
    ];
    for (const rel of removedPaths) {
      assert.equal(existsSync(resolve(ROOT, rel)), false, `Legacy v1 artifact must be removed: ${rel}`);
    }

    const pkg = JSON.parse(readProjectFile('package.json'));
    assert.equal(pkg?.scripts?.['config:generate'], undefined, 'package.json must not keep config:generate script');
  });
});

describe('AC-03: Idempotent Ubuntu VPS bootstrap script', () => {
  it('uses bash strict mode, LF line endings, validated UFW rules, strict Docker Compose check, and deploy user', () => {
    const script = readProjectFile('deploy/vps-bootstrap.sh');

    assert.equal(script.includes('\r'), false, 'deploy/vps-bootstrap.sh must use LF line endings');
    assert.match(script, /^#!\/usr\/bin\/env bash\n/);
    assert.match(script, /set -euo pipefail/);
    assert.match(script, /EUID/);
    assert.match(script, /docker-compose-plugin/);
    assert.doesNotMatch(script, /docker-compose-plugin\s*\|\|\s*true/, 'must not silently ignore compose plugin failure');
    assert.match(script, /docker compose version/);
    assert.match(script, /\/etc\/docker\/daemon\.json/);
    assert.match(script, /"log-driver":\s*"json-file"/);
    assert.match(script, /"max-size":\s*"10m"/);
    assert.match(script, /"max-file":\s*"3"/);
    assert.match(script, /ufw allow "\$\{SSH_PORT\}\/tcp"/);
    assert.match(script, /ufw allow 80\/tcp/);
    assert.match(script, /ufw allow 443\/tcp/);
    assert.match(script, /ufw --force enable/);
    assert.match(script, /id -u "\$\{DEPLOY_USER\}"/);
    assert.match(script, /usermod -aG docker "\$\{DEPLOY_USER\}"/);
    assert.match(script, /\/opt\/landing-page/);
    assert.match(script, /authorized_keys/);
    assert.match(script, /\/etc\/cron\.d\/landing-page-backup/);
    assert.match(script, /backups/);

    const sshRuleIndex = script.indexOf('ufw allow "${SSH_PORT}/tcp"');
    const ufwEnableIndex = script.indexOf('ufw --force enable');
    assert.ok(sshRuleIndex > -1 && ufwEnableIndex > sshRuleIndex, 'SSH UFW rule must precede ufw enable');
  });

  it('provides an idempotent WAL-safe SQLite backup script with retention cleanup', () => {
    const backupScript = readProjectFile('deploy/backup-sqlite.sh');
    assert.equal(backupScript.includes('\r'), false, 'deploy/backup-sqlite.sh must use LF line endings');
    assert.match(backupScript, /^#!\/usr\/bin\/env bash\n/);
    assert.match(backupScript, /set -euo pipefail/);
    assert.match(backupScript, /umask 077/);
    assert.match(backupScript, /PRAGMA busy_timeout = 5000/);
    assert.match(backupScript, /VACUUM INTO \?/);
    assert.match(backupScript, /createReadStream/);
    assert.match(backupScript, /gzip -t/);
    assert.match(backupScript, /chmod 600/);
    assert.match(backupScript, /RETENTION_DAYS/);
    assert.match(backupScript, /find\s+"?\$\{BACKUP_DIR\}"?.*-mtime\s+\+"?\$\{RETENTION_DAYS\}"?.*-delete/);
    const mvIdx = backupScript.indexOf('mv "${TMP_OUT}" "${FINAL_OUT}"');
    const pruneIdx = backupScript.indexOf('find "${BACKUP_DIR}"');
    assert.ok(mvIdx > -1 && pruneIdx > mvIdx, 'Old backup pruning must run only after mv succeeds');
  });
});

describe('AC-04 / AC-08: Privacy & placeholder hygiene across deploy files and docs', () => {
  const filesToCheck = [
    '.github/workflows/deploy.yml',
    'deploy/docker-compose.yml',
    'deploy/Caddyfile',
    'deploy/.env.example',
    'deploy/vps-bootstrap.sh',
    'deploy/backup-sqlite.sh',
    'api/Dockerfile',
    'docs/deploy-vps.md',
    'docs/adr/0003-vps-deploy-with-ghcr-and-caddy.md',
    'docs/adr/0004-fastify-sqlite-cms-api-and-admin-panel.md',
    'docs/project/codebase-map.md',
  ];

  it('provides complete placeholder variables in deploy/.env.example', () => {
    const envExample = readProjectFile('deploy/.env.example');

    const expectedKeys = [
      'IMAGE_REF=',
      'API_IMAGE_REF=',
      'APP_DOMAIN=example.com',
      'ADMIN_USERNAME=',
      'ADMIN_PASSWORD_HASH=',
      'SESSION_SECRET=',
      'UMAMI_WEBSITE_ID=',
      'UMAMI_SCRIPT_URL=',
    ];

    for (const key of expectedKeys) {
      assert.equal(envExample.includes(key), true, `deploy/.env.example must include ${key}`);
    }
  });

  it('includes MIT LICENSE, CI badge in README, and fallback OG/Twitter meta tags in index.html', () => {
    const license = readProjectFile('LICENSE');
    assert.match(license, /MIT License/);
    const readme = readProjectFile('README.md');
    assert.match(readme, /actions\/workflows\/deploy\.yml\/badge\.svg/);
    const indexHtml = readProjectFile('src/index.html');
    assert.match(indexHtml, /property="og:title"/);
    assert.match(indexHtml, /property="og:description"/);
    assert.match(indexHtml, /name="twitter:card"/);
  });

  it('configures Dependabot security-only npm updates (limit 0) and allows dependabot/* PR branches', () => {
    const dependabot = readProjectFile('.github/dependabot.yml');
    assert.equal(dependabot.includes('\t'), false, 'dependabot.yml must not contain tab characters');
    assert.match(dependabot, /^version:\s*2\s*$/m);
    assert.match(dependabot, /package-ecosystem:\s*"?npm"?/);
    assert.match(dependabot, /directory:\s*"?\/"?\s*$/m);
    assert.match(dependabot, /directory:\s*"?\/api"?\s*$/m);
    assert.match(dependabot, /interval:\s*"?weekly"?/);
    assert.equal(
      (dependabot.match(/^\s+open-pull-requests-limit:\s*0\s*$/gm) ?? []).length,
      2,
      'dependabot.yml must set open-pull-requests-limit: 0 for both root and api',
    );

    const prBranchCheck = readProjectFile('.github/workflows/pr-branch-check.yml');
    assert.match(prBranchCheck, /\^\(feature\|hotfix\|dependabot\)\/\.\+/);
  });

  it('contains no private keys, emails, non-example public IPv4 addresses, or personal domain strings', () => {
    const ipv4Regex = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
    const allowedIps = new Set(['127.0.0.1', '0.0.0.0']);

    for (const relativePath of filesToCheck) {
      const content = readProjectFile(relativePath);

      assert.doesNotMatch(content, /BEGIN [A-Z ]*PRIVATE KEY/, `${relativePath} must not contain private keys`);
      assert.doesNotMatch(content, /\b[A-Z0-9._%+-]+@(?!example\.com\b)[A-Z0-9.-]+\.[A-Z]{2,}\b/i, `${relativePath} must not contain personal emails`);
      assert.doesNotMatch(content, /\b[a-z0-9-]+-[a-z0-9-]+\.com\b/i, `${relativePath} must not hardcode personal .com domains`);

      const ips = content.match(ipv4Regex) ?? [];
      for (const ip of ips) {
        const isRfc5737DocIp = ip.startsWith('203.0.113.') || ip.startsWith('198.51.100.') || ip.startsWith('192.0.2.');
        assert.equal(
          allowedIps.has(ip) || isRfc5737DocIp,
          true,
          `${relativePath} contains unexpected IPv4 address: ${ip}`
        );
      }
    }
  });
});
