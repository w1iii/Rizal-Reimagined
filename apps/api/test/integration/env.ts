import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Loads the repository .env (local development) when test URLs are not already set (CI sets them). */
export function testEnv() {
  const envFile = resolve(import.meta.dirname, '../../../../.env');
  if (!process.env.TEST_DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);
  const migrator = process.env.TEST_DATABASE_URL;
  const api = process.env.TEST_API_DATABASE_URL;
  if (!migrator || !api) {
    throw new Error('TEST_DATABASE_URL and TEST_API_DATABASE_URL are required. Run `npm run db:start` for a local disposable cluster.');
  }
  return { migrator, api };
}
