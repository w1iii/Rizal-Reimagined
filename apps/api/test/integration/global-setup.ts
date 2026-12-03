import { resolve } from 'node:path';
import { runner } from 'node-pg-migrate';
import pg from 'pg';
import { loadRelease } from '../../src/content/load.js';
import { createPool } from '../../src/db/pool.js';
import { seedRelease } from '../../src/db/seed.js';
import { testEnv } from './env.js';

/** Fresh disposable schema: drop everything, migrate from zero, seed the current release. */
export default async function setup() {
  const { migrator } = testEnv();
  const client = new pg.Client({ connectionString: migrator });
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await client.end();
  await runner({
    databaseUrl: migrator,
    dir: resolve(import.meta.dirname, '../../../../db/migrations'),
    direction: 'up',
    migrationsTable: 'pgmigrations',
    log: () => undefined,
  });
  const pool = createPool(migrator, { statementTimeoutMs: 60_000 });
  await seedRelease(pool, loadRelease());
  await pool.end();
}
