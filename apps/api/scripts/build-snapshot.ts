/**
 * Generates the same-origin public snapshot from the seeded database using the API's own
 * service layer, so snapshot and API responses come from one code path and one release.
 * Output: apps/web/public/content/v1/** (committed). Never includes answer keys.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { SCHEMA_VERSION } from '@rizal/contracts';
import { createPool } from '../src/db/pool.js';
import * as content from '../src/services/content.js';

const OUT = resolve(import.meta.dirname, '../../web/public/content/v1');
const url = process.env.API_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error('API_DATABASE_URL (or DATABASE_URL) is required.');
const db = createPool(url);

try {
  const m = await content.getReleaseMeta(db);
  const meta = (extra: object = {}) => ({
    schemaVersion: SCHEMA_VERSION,
    contentVersion: m.contentVersion,
    releaseStatus: m.releaseStatus,
    source: 'snapshot' as const,
    ...extra,
  });
  rmSync(OUT, { recursive: true, force: true });
  let files = 0;
  const write = (path: string, data: unknown, extra: object = {}) => {
    const file = join(OUT, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ data, meta: meta(extra) }));
    files++;
  };
  const ALL = { limit: 100, offset: 0 };

  const journey = await content.getJourney(db);
  write('journey.json', journey);
  for (const e of journey.events) write(`events/${e.id}.json`, await content.getEvent(db, e.id));

  const works = await content.listWorks(db, ALL);
  write('works.json', works.items, { ...ALL, total: works.total });
  for (const w of works.items) write(`works/${w.id}.json`, await content.getWork(db, w.id));

  const guides = await content.listGuides(db, ALL);
  write('study-guides.json', guides.items, { ...ALL, total: guides.total });

  const quizzes = await content.listQuizzes(db, m.contentVersion);
  write('quizzes.json', quizzes);
  for (const q of quizzes) write(`quizzes/${q.id}.json`, await content.getQuiz(db, q.id, m.contentVersion));

  const dilemmas = await content.listDilemmas(db);
  write('dilemmas.json', dilemmas);
  for (const d of dilemmas) write(`dilemmas/${d.id}.json`, await content.getDilemma(db, d.id));

  const refs = await content.listReferences(db, ALL);
  write('references.json', refs.items, { ...ALL, total: refs.total });

  writeFileSync(
    join(OUT, 'manifest.json'),
    JSON.stringify({ schemaVersion: SCHEMA_VERSION, contentVersion: m.contentVersion, releaseStatus: m.releaseStatus, files }, null, 2),
  );
  console.log(`Snapshot ${m.contentVersion}: ${files} files written to ${OUT}`);
} finally {
  await db.end();
}
