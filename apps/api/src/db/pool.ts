import pg from 'pg';

export type Db = pg.Pool;
export type Queryable = pg.Pool | pg.PoolClient;

/** DATE columns stay ISO strings (YYYY-MM-DD); never converted through JS Date. */
pg.types.setTypeParser(1082, (v) => v);

export function createPool(connectionString: string, options: { max?: number; statementTimeoutMs?: number } = {}): Db {
  const url = new URL(connectionString);
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  return new pg.Pool({
    connectionString,
    max: options.max ?? 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: options.statementTimeoutMs ?? 5_000,
    // Hosted databases (e.g. Neon) require TLS; local development does not.
    ssl: local ? undefined : { rejectUnauthorized: true },
  });
}

/** Multi-row parameterized insert. Values are always parameters; identifiers are code constants. */
export async function insertMany(db: Queryable, table: string, columns: string[], rows: unknown[][]): Promise<void> {
  const chunk = Math.max(1, Math.floor(60_000 / columns.length));
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    const params: unknown[] = [];
    const tuples = part.map((row) => {
      const ph = row.map((v) => {
        params.push(v);
        return `$${params.length}`;
      });
      return `(${ph.join(', ')})`;
    });
    await db.query(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${tuples.join(', ')}`, params);
  }
}
