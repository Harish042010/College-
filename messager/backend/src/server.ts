import { createApp } from './app.js';
import { loadEnv } from './utils/env.js';

const env = loadEnv();
const app = createApp(env);

const server = app.listen(env.PORT, () => {
  console.info(
    JSON.stringify({
      ts: new Date().toISOString(),
      event: 'server_started',
      service: 'vesper-backend',
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
    }),
  );
});

function shutdown(signal: string) {
  console.info(
    JSON.stringify({
      ts: new Date().toISOString(),
      event: 'server_shutting_down',
      signal,
    }),
  );
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
