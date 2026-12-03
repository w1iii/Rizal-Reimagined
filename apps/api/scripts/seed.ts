import { loadRelease } from '../src/content/load.js';
import { createPool } from '../src/db/pool.js';
import { seedRelease } from '../src/db/seed.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required (migrator role).');
const pool = createPool(url, { statementTimeoutMs: 60_000 });
try {
  const release = loadRelease();
  const result = await seedRelease(pool, release, { withdraw: process.argv.includes('--withdraw') });
  console.log(`Seeded release ${result.version}.`, result.withdrawn ? `Withdrew: ${JSON.stringify(result.orphans)}` : '');
} finally {
  await pool.end();
}
