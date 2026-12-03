import { afterAll, describe, expect, it } from 'vitest';
import { loadRelease } from '../../src/content/load.js';
import { createPool } from '../../src/db/pool.js';
import { seedRelease } from '../../src/db/seed.js';
import { testEnv } from './env.js';

const env = testEnv();
const migrator = createPool(env.migrator, { statementTimeoutMs: 60_000 });
const apiRole = createPool(env.api);
afterAll(async () => {
  await migrator.end();
  await apiRole.end();
});

const TABLES = [
  'historical_sources', 'historical_periods', 'locations', 'location_visits', 'historical_events', 'event_periods',
  'event_locations', 'event_sources', 'historical_claim_variants', 'journey_segments', 'segment_sources', 'literary_works',
  'literary_editions', 'work_sections', 'work_sources', 'event_literary_works', 'study_guides', 'guide_sections',
  'guide_sources', 'quizzes', 'quiz_questions', 'quiz_options', 'identification_answers', 'question_sources',
  'dilemma_scenarios', 'dilemma_nodes', 'dilemma_choices', 'scenario_sources',
];

async function fingerprint() {
  const out: Record<string, string> = {};
  for (const t of TABLES) {
    // md5 over sorted row text: equal fingerprints mean identical content, not just counts.
    const { rows } = await migrator.query(`SELECT count(*)::int AS n, md5(coalesce(string_agg(x::text, '|' ORDER BY x::text), '')) AS h FROM ${t} x`);
    out[t] = `${rows[0].n}:${rows[0].h}`;
  }
  return out;
}

describe('migrations and seeds', () => {
  it('re-running the seed is idempotent (identical table contents)', async () => {
    const before = await fingerprint();
    await seedRelease(migrator, loadRelease());
    expect(await fingerprint()).toEqual(before);
  });

  it('refuses to silently delete records missing from the release, and withdraws them only on request', async () => {
    await migrator.query(
      `INSERT INTO historical_sources (id, type, title, rights) VALUES ('orphan-source', 'secondary', 'Orphan', 'n/a')`,
    );
    await expect(seedRelease(migrator, loadRelease())).rejects.toThrow(/orphan-source/);
    const still = await migrator.query(`SELECT 1 FROM historical_sources WHERE id = 'orphan-source'`);
    expect(still.rowCount).toBe(1);
    const r = await seedRelease(migrator, loadRelease(), { withdraw: true });
    expect(r.orphans).toEqual({ historical_sources: ['orphan-source'] });
    const gone = await migrator.query(`SELECT 1 FROM historical_sources WHERE id = 'orphan-source'`);
    expect(gone.rowCount).toBe(0);
  });

  it('the API role is read-only', async () => {
    await expect(apiRole.query(`DELETE FROM quizzes`)).rejects.toThrow(/permission denied/);
    await expect(apiRole.query(`INSERT INTO historical_periods VALUES ('x','x','x',99,1,2)`)).rejects.toThrow(/permission denied/);
  });

  it('enforces coordinate, segment and quiz integrity constraints', async () => {
    await expect(
      migrator.query(`INSERT INTO locations (id, name, modern_name, region, longitude, latitude, coordinate_precision, significance)
                      VALUES ('bad', 'b', 'b', 'asia', 200, 10, 'city', 's')`),
    ).rejects.toThrow(/check constraint/);
    await expect(
      migrator.query(`INSERT INTO locations (id, name, modern_name, region, longitude, latitude, coordinate_precision, significance)
                      VALUES ('half', 'b', 'b', 'asia', 10, NULL, 'city', 's')`),
    ).rejects.toThrow(/check constraint/);
    await expect(
      migrator.query(`INSERT INTO journey_segments (id, departure_event_id, arrival_event_id, geometry_class, coordinates, note)
                      VALUES ('loop', 'birth-in-calamba', 'birth-in-calamba', 'illustrative', '[[0,0],[1,1]]', 'n')`),
    ).rejects.toThrow(/check constraint/);
    await expect(
      migrator.query(`UPDATE quiz_options SET correct = true WHERE quiz_id = 'life-and-travels' AND question_id = 'birth-date'`),
    ).rejects.toThrow(/quiz_options_one_correct/);
  });

  it('dilemma choices cannot point at another scenario’s node', async () => {
    await expect(
      migrator.query(`INSERT INTO dilemma_choices (scenario_id, id, from_node_id, to_node_id, label, hypothetical_consequence, position)
                      VALUES ('singapore-1896', 'cross', 'harbour', 'hong-kong', 'x', 'x', 9)`),
    ).rejects.toThrow(/foreign key/);
  });
});
