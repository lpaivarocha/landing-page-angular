import { loadConfig } from './config.js';
import { buildApp } from './app.js';

async function start(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp(config);

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: config.port, host: config.host });
}

start().catch((err) => {
  console.error('Failed to start CMS API:', err);
  process.exit(1);
});
