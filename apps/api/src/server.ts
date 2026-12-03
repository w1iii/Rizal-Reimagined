import { pino } from 'pino';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db/pool.js';

const config = loadConfig();
const logger = pino({ level: config.NODE_ENV === 'production' ? 'info' : 'debug', redact: ['req.headers.authorization', 'req.headers.cookie'] });
const db = createPool(config.API_DATABASE_URL, { max: config.DB_POOL_MAX });
const app = createApp({ db, config, logger });

const server = app.listen(config.PORT, '0.0.0.0', () => logger.info({ port: config.PORT }, 'API listening'));
server.requestTimeout = config.REQUEST_TIMEOUT_MS;
server.headersTimeout = config.REQUEST_TIMEOUT_MS + 1000;

let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down: draining requests');
  server.close(async () => {
    await db.end().catch(() => undefined);
    logger.info('shutdown complete');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
