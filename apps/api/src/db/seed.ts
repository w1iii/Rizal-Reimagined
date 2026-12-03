import { dateBounds, formatHistoricalDate, normalizeAnswer, type HistoricalDate } from '@rizal/contracts';
import type { Release } from '../content/load.js';
import { insertMany, type Db, type Queryable } from './pool.js';

export interface SeedResult {
  version: string;
  orphans: Record<string, string[]>;
  withdrawn: boolean;
}

const TOP_LEVEL: { table: string; ids: (r: Release) => string[] }[] = [
  { table: 'journey_segments', ids: (r) => r.segments.map((s) => s.id) },
  { table: 'historical_events', ids: (r) => r.events.map((e) => e.id) },
  { table: 'location_visits', ids: (r) => r.visits.map((v) => v.id) },
  { table: 'study_guides', ids: (r) => r.guides.map((g) => g.id) },
  { table: 'literary_works', ids: (r) => r.works.map((w) => w.id) },
  { table: 'locations', ids: (r) => r.locations.map((l) => l.id) },
  { table: 'historical_periods', ids: (r) => r.periods.map((p) => p.id) },
  { table: 'quizzes', ids: (r) => r.quizzes.map((q) => q.id) },
  { table: 'dilemma_scenarios', ids: (r) => r.dilemmas.map((d) => d.id) },
  { table: 'historical_sources', ids: (r) => r.sources.map((s) => s.id) },
];

async function upsert(db: Queryable, table: string, columns: string[], row: unknown[], key = 'id') {
  const ph = row.map((_, i) => `$${i + 1}`).join(', ');
  const updates = columns.filter((c) => c !== key).map((c) => `${c} = EXCLUDED.${c}`).join(', ');
  await db.query(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${ph}) ON CONFLICT (${key}) DO UPDATE SET ${updates}`, row);
}

/**
 * Idempotent, transactional seed from a validated release. Child collections of each record are
 * replaced from content; top-level records missing from the release abort the seed unless
 * `withdraw` is true (explicit withdrawal, never silent deletion).
 */
export async function seedRelease(pool: Db, r: Release, options: { withdraw?: boolean } = {}): Promise<SeedResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const orphans: Record<string, string[]> = {};
    for (const t of TOP_LEVEL) {
      const { rows } = await client.query<{ id: string }>(`SELECT id FROM ${t.table} WHERE NOT (id = ANY($1::text[]))`, [t.ids(r)]);
      if (rows.length) orphans[t.table] = rows.map((x) => x.id);
    }
    if (Object.keys(orphans).length && !options.withdraw) {
      throw new Error(
        `Database holds records absent from release ${r.release.version}: ${JSON.stringify(orphans)}. ` +
          'Re-run with --withdraw to remove them explicitly.',
      );
    }
    if (options.withdraw) {
      for (const t of TOP_LEVEL) {
        const ids = orphans[t.table];
        if (!ids?.length) continue;
        if (t.table === 'historical_events') {
          await client.query('DELETE FROM journey_segments WHERE departure_event_id = ANY($1) OR arrival_event_id = ANY($1)', [ids]);
        }
        await client.query(`DELETE FROM ${t.table} WHERE id = ANY($1::text[])`, [ids]);
      }
    }

    await client.query(
      `INSERT INTO content_release (singleton, version, status, schema_version, notes, seeded_at)
       VALUES (true, $1, $2, $3, $4, now())
       ON CONFLICT (singleton) DO UPDATE SET version = EXCLUDED.version, status = EXCLUDED.status,
         schema_version = EXCLUDED.schema_version, notes = EXCLUDED.notes, seeded_at = now()`,
      [r.release.version, r.release.status, r.release.schemaVersion, r.release.notes ?? null],
    );

    for (const s of r.sources) {
      await upsert(client, 'historical_sources', ['id', 'type', 'title', 'author', 'publisher', 'year', 'url', 'accessed', 'rights', 'notes'], [
        s.id, s.type, s.title, s.author, s.publisher, s.year, s.url, s.accessed, s.rights, s.notes,
      ]);
    }
    // Periods: clear display_order first to avoid transient unique collisions on reorder.
    await client.query('UPDATE historical_periods SET display_order = -display_order - 1000');
    for (const p of r.periods) {
      await upsert(client, 'historical_periods', ['id', 'title', 'description', 'display_order', 'start_year', 'end_year'], [
        p.id, p.title, p.description, p.order, p.startYear, p.endYear,
      ]);
    }
    for (const l of r.locations) {
      await upsert(
        client,
        'locations',
        ['id', 'name', 'historical_name', 'modern_name', 'region', 'longitude', 'latitude', 'coordinate_precision', 'coordinate_note', 'significance'],
        [l.id, l.name, l.historicalName, l.modernName, l.region, l.lng, l.lat, l.coordinatePrecision, l.coordinateNote, l.significance],
      );
    }
    for (const v of r.visits) {
      await upsert(client, 'location_visits', ['id', 'location_id', 'label', 'date', 'date_label', 'earliest', 'latest'], [
        v.id, v.location, v.label, JSON.stringify(v.date), v.dateLabel, visitBound(v.date, 'earliest'), visitBound(v.date, 'latest'),
      ]);
    }

    await client.query('UPDATE historical_events SET display_order = -display_order - 100000');
    for (const e of r.events) {
      await upsert(
        client,
        'historical_events',
        ['id', 'display_order', 'title', 'date', 'date_label', 'earliest', 'latest', 'date_precision', 'summary', 'significance', 'narrative', 'verification_status', 'visit_id'],
        [e.id, e.order, e.title, JSON.stringify(e.date), e.dateLabel, e.earliest, e.latest, e.date.precision, e.summary, e.significance, e.narrative, e.status, e.visit],
      );
    }
    const eventIds = r.events.map((e) => e.id);
    for (const t of ['event_periods', 'event_locations', 'event_sources', 'historical_claim_variants', 'event_literary_works']) {
      await client.query(`DELETE FROM ${t} WHERE event_id = ANY($1::text[])`, [eventIds]);
    }
    await insertMany(client, 'event_periods', ['event_id', 'period_id'], r.events.flatMap((e) => e.periods.map((p) => [e.id, p])));
    await insertMany(
      client,
      'event_locations',
      ['event_id', 'location_id', 'role'],
      r.events.filter((e) => e.location).map((e) => [e.id, e.location, 'primary']),
    );
    await insertMany(
      client,
      'event_sources',
      ['event_id', 'source_id', 'position', 'locator', 'claim', 'excerpt'],
      r.events.flatMap((e) => e.citations.map((c, i) => [e.id, c.source, i, c.locator, c.claim, c.excerpt ?? null])),
    );
    await insertMany(
      client,
      'historical_claim_variants',
      ['event_id', 'claim_key', 'alternative_text', 'source_id', 'locator', 'review_note'],
      r.events.flatMap((e) => e.variants.map((v) => [e.id, v.claimKey, v.alternative, v.source, v.locator, v.note])),
    );

    // Works
    for (const w of r.works) {
      await upsert(
        client,
        'literary_works',
        ['id', 'title', 'english_title', 'genre', 'date', 'date_label', 'earliest', 'summary', 'themes', 'context', 'significance', 'characters'],
        [w.id, w.title, w.englishTitle, w.genre, JSON.stringify(w.date), formatLabel(w.date), visitBound(w.date, 'earliest'), w.summary, w.themes, w.context, w.significance, JSON.stringify(w.characters)],
      );
    }
    const workIds = r.works.map((w) => w.id);
    for (const t of ['literary_editions', 'work_sections', 'work_sources']) {
      await client.query(`DELETE FROM ${t} WHERE work_id = ANY($1::text[])`, [workIds]);
    }
    await insertMany(
      client,
      'literary_editions',
      ['id', 'work_id', 'language', 'title', 'translator', 'year', 'rights', 'source_id', 'url', 'full_text', 'position'],
      r.works.flatMap((w) => w.editions.map((e, i) => [e.id, w.id, e.language, e.title, e.translator, e.year, e.rights, e.source, e.url, e.text, i])),
    );
    await insertMany(
      client,
      'work_sections',
      ['id', 'work_id', 'number', 'label', 'title', 'summary', 'locator'],
      r.works.flatMap((w) => w.sections.map((s) => [`${w.id}-${s.number}`, w.id, s.number, s.label, s.title, s.summary ?? null, s.locator ?? null])),
    );
    await insertMany(
      client,
      'work_sources',
      ['work_id', 'source_id', 'position', 'locator', 'claim', 'excerpt'],
      r.works.flatMap((w) => w.citations.map((c, i) => [w.id, c.source, i, c.locator, c.claim, c.excerpt ?? null])),
    );
    await insertMany(
      client,
      'event_literary_works',
      ['event_id', 'work_id', 'relation'],
      r.events.flatMap((e) => e.works.map((w) => [e.id, w.id, w.relation])),
    );

    // Segments
    for (const s of r.segments) {
      await upsert(client, 'journey_segments', ['id', 'departure_event_id', 'arrival_event_id', 'geometry_class', 'coordinates', 'method', 'note'], [
        s.id, s.from, s.to, s.class, JSON.stringify(s.coordinates), s.method, s.note,
      ]);
    }
    await client.query('DELETE FROM segment_sources WHERE segment_id = ANY($1::text[])', [r.segments.map((s) => s.id)]);
    await insertMany(client, 'segment_sources', ['segment_id', 'source_id'], r.segments.flatMap((s) => s.sources.map((src) => [s.id, src])));

    // Study guides
    for (const [i, g] of r.guides.entries()) {
      await upsert(client, 'study_guides', ['id', 'title', 'topic', 'work_id', 'summary', 'position'], [g.id, g.title, g.topic, g.work, g.summary, i]);
    }
    await client.query('DELETE FROM guide_sections WHERE guide_id = ANY($1::text[])', [r.guides.map((g) => g.id)]);
    await insertMany(
      client,
      'guide_sections',
      ['id', 'guide_id', 'position', 'kind', 'heading', 'body', 'author'],
      r.guides.flatMap((g) => g.sections.map((s, i) => [s.id, g.id, i, s.kind, s.heading, s.body, s.author ?? null])),
    );
    await insertMany(
      client,
      'guide_sources',
      ['guide_id', 'section_id', 'position', 'source_id', 'locator', 'claim', 'excerpt'],
      r.guides.flatMap((g) => g.sections.flatMap((s) => s.citations.map((c, i) => [g.id, s.id, i, c.source, c.locator, c.claim, c.excerpt ?? null]))),
    );

    // Quizzes
    for (const [i, q] of r.quizzes.entries()) {
      await upsert(client, 'quizzes', ['id', 'title', 'topic', 'description', 'position'], [q.id, q.title, q.topic, q.description, i]);
    }
    await client.query('DELETE FROM quiz_questions WHERE quiz_id = ANY($1::text[])', [r.quizzes.map((q) => q.id)]);
    await insertMany(
      client,
      'quiz_questions',
      ['quiz_id', 'id', 'kind', 'prompt', 'explanation', 'position', 'points'],
      r.quizzes.flatMap((q) => q.questions.map((x, i) => [q.id, x.id, x.kind, x.prompt, x.explanation, i, x.points])),
    );
    await insertMany(
      client,
      'quiz_options',
      ['quiz_id', 'question_id', 'id', 'label', 'position', 'correct'],
      r.quizzes.flatMap((q) => q.questions.flatMap((x) => (x.options ?? []).map((o, i) => [q.id, x.id, o.id, o.label, i, o.correct === true]))),
    );
    await insertMany(
      client,
      'identification_answers',
      ['quiz_id', 'question_id', 'accepted_answer', 'normalized_answer', 'position'],
      r.quizzes.flatMap((q) => q.questions.flatMap((x) => (x.accepted ?? []).map((a, i) => [q.id, x.id, a, normalizeAnswer(a), i]))),
    );
    await insertMany(
      client,
      'question_sources',
      ['quiz_id', 'question_id', 'position', 'source_id', 'locator', 'claim', 'excerpt'],
      r.quizzes.flatMap((q) => q.questions.flatMap((x) => x.citations.map((c, i) => [q.id, x.id, i, c.source, c.locator, c.claim, c.excerpt ?? null]))),
    );

    // Dilemmas (start node FK is deferred to commit)
    for (const [i, d] of r.dilemmas.entries()) {
      await upsert(
        client,
        'dilemma_scenarios',
        ['id', 'title', 'setting', 'summary', 'context', 'actual_history', 'disclaimer', 'version', 'start_node_id', 'position'],
        [d.id, d.title, d.setting, d.summary, d.context, d.actualHistory, d.disclaimer, d.version, d.start, i],
      );
    }
    const dilemmaIds = r.dilemmas.map((d) => d.id);
    await client.query('DELETE FROM dilemma_nodes WHERE scenario_id = ANY($1::text[])', [dilemmaIds]);
    await client.query('DELETE FROM scenario_sources WHERE scenario_id = ANY($1::text[])', [dilemmaIds]);
    await insertMany(
      client,
      'dilemma_nodes',
      ['scenario_id', 'id', 'title', 'narrative', 'reflection', 'terminal', 'position'],
      r.dilemmas.flatMap((d) => d.nodes.map((n, i) => [d.id, n.id, n.title, n.narrative, n.reflection, n.terminal, i])),
    );
    await insertMany(
      client,
      'dilemma_choices',
      ['scenario_id', 'id', 'from_node_id', 'to_node_id', 'label', 'hypothetical_consequence', 'position'],
      r.dilemmas.flatMap((d) => d.choices.map((c, i) => [d.id, c.id, c.from, c.to, c.label, c.consequence, i])),
    );
    await insertMany(
      client,
      'scenario_sources',
      ['scenario_id', 'position', 'source_id', 'locator', 'claim', 'excerpt'],
      r.dilemmas.flatMap((d) => d.citations.map((c, i) => [d.id, i, c.source, c.locator, c.claim, c.excerpt ?? null])),
    );

    await client.query('COMMIT');
    return { version: r.release.version, orphans, withdrawn: !!options.withdraw && Object.keys(orphans).length > 0 };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

function visitBound(d: HistoricalDate, which: 'earliest' | 'latest'): string | null {
  return dateBounds(d)[which];
}
function formatLabel(d: HistoricalDate): string {
  return formatHistoricalDate(d);
}
