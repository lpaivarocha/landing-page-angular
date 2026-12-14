import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { hashPassword } from '../auth/password.js';

async function main(): Promise<void> {
  let password = process.argv[2] ?? '';

  if (!password) {
    const rl = createInterface({ input: stdin, output: stdout });
    try {
      password = await rl.question('Enter admin password to hash: ');
    } finally {
      rl.close();
    }
  }

  const trimmed = password.trim();
  if (trimmed.length < 10) {
    console.error('Error: password must be at least 10 characters long.');
    process.exit(1);
  }

  console.log(hashPassword(trimmed));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
