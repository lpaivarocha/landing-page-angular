import { loadConfig } from './config.js';
import { buildApp } from './app.js';

async function start(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp(config);

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;

    const forceTimer = setTimeout(() => {
      console.error(`Forced exit after graceful shutdown timeout (${signal}).`);
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    try {
      await app.close();
      process.exit(0);
    } catch (err) {
      console.error('Error during graceful shutdown:', err);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: config.port, host: config.host });
}

start().catch((err) => {
  console.error('Failed to start CMS API:', err);
  process.exit(1);
});
