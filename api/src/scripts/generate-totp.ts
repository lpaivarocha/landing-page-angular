import { buildOtpAuthUri, generateTotpSecret } from '../auth/totp.js';

const accountName = process.argv[2]?.trim() || 'admin';
const issuer = process.argv[3]?.trim() || 'DevLogCMS';

const secret = generateTotpSecret();
const uri = buildOtpAuthUri({ secret, accountName, issuer });

console.log('ADMIN_TOTP_SECRET (save in GitHub Environment production Secrets):');
console.log(secret);
console.log('');
console.log('otpauth URI (import into Google Authenticator, Authy, 1Password, or Bitwarden):');
console.log(uri);
