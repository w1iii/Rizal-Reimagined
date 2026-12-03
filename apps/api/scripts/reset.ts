/** Local development only: drop the schema, migrate from zero and seed the current release. */
import { resolve } from 'node:path';
import { runner } from 'node-pg-migrate';
import pg from 'pg';
import { loadRelease } from '../src/content/load.js';
import { createPool } from '../src/db/pool.js';
import { seedRelease } from '../src/db/seed.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required.');
const host = new URL(url).hostname;
if (process.env.NODE_ENV === 'production' || !['127.0.0.1', 'localhost'].includes(host)) {
  throw new Error(`Refusing to reset a non-local database (${host}). Use reviewed migrations and seeds instead.`);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
await client.end();
await runner({ databaseUrl: url, dir: resolve(import.meta.dirname, '../../../db/migrations'), direction: 'up', migrationsTable: 'pgmigrations', log: () => undefined });
const pool = createPool(url, { statementTimeoutMs: 60_000 });
await seedRelease(pool, loadRelease());
await pool.end();
console.log('Local database reset, migrated and seeded.');
