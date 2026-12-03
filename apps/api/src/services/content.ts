import {
  normalizeAnswer,
  type Citation,
  type DilemmaDetail,
  type DilemmaSummary,
  type EvaluateRequest,
  type EvaluateResponse,
  type EventDetail,
  type EventSummary,
  type Journey,
  type Location,
  type Period,
  type PublicQuiz,
  type QuizSummary,
  type Reference,
  type Segment,
  type StudyGuide,
  type Visit,
  type WorkDetail,
  type WorkSummary,
} from '@rizal/contracts';
import type { Queryable } from '../db/pool.js';
import { HttpError } from '../http/errors.js';

/* All queries are parameterized; identifiers are constants. Lists are bounded by callers. */

export interface ReleaseMeta {
  contentVersion: string;
  releaseStatus: 'draft' | 'reviewed';
}

export async function getReleaseMeta(db: Queryable): Promise<ReleaseMeta> {
  const { rows } = await db.query<{ version: string; status: 'draft' | 'reviewed' }>('SELECT version, status FROM content_release');
  if (!rows[0]) throw new HttpError(503, 'CONTENT_UNAVAILABLE', 'No content release has been published.');
  return { contentVersion: rows[0].version, releaseStatus: rows[0].status };
}

const CITATION_JSON = (alias: string) => `
  json_build_object('sourceId', ${alias}.source_id, 'sourceTitle', hs.title, 'locator', ${alias}.locator,
    'claim', ${alias}.claim, 'excerpt', ${alias}.excerpt, 'url', hs.url)`;

/* ---------- Journey ---------- */

export async function listPeriods(db: Queryable): Promise<Period[]> {
  const { rows } = await db.query(
    `SELECT id, title, description, display_order AS "order", start_year AS "startYear", end_year AS "endYear"
     FROM historical_periods ORDER BY display_order`,
  );
  return rows;
}

const LOCATION_COLUMNS = `l.id, l.name, l.historical_name AS "historicalName", l.modern_name AS "modernName", l.region,
  l.longitude AS lng, l.latitude AS lat, l.coordinate_precision AS "coordinatePrecision",
  l.coordinate_note AS "coordinateNote", l.significance`;

export async function listLocations(db: Queryable, q: { region?: string; limit: number; offset: number }) {
  const where = q.region ? 'WHERE l.region = $3' : '';
  const params: unknown[] = [q.limit, q.offset, ...(q.region ? [q.region] : [])];
  const { rows } = await db.query<Location & { total: string }>(
    `SELECT ${LOCATION_COLUMNS}, count(*) OVER() AS total FROM locations l ${where} ORDER BY l.name, l.id LIMIT $1 OFFSET $2`,
    params,
  );
  return { items: rows.map(({ total: _t, ...l }) => l), total: Number(rows[0]?.total ?? 0) };
}

const EVENT_SUMMARY_SQL = `
  SELECT e.id, e.display_order AS "order", e.title, e.date, e.date_label AS "dateLabel",
    e.earliest, e.latest, el.location_id AS "locationId", e.visit_id AS "visitId",
    coalesce((SELECT array_agg(ep.period_id ORDER BY p.display_order) FROM event_periods ep
      JOIN historical_periods p ON p.id = ep.period_id WHERE ep.event_id = e.id), '{}') AS "periodIds",
    e.summary,
    coalesce((SELECT array_agg(DISTINCT elw.work_id) FROM event_literary_works elw WHERE elw.event_id = e.id), '{}') AS "workIds",
    e.verification_status AS "verificationStatus"
  FROM historical_events e
  LEFT JOIN event_locations el ON el.event_id = e.id AND el.role = 'primary'
  LEFT JOIN locations l ON l.id = el.location_id`;

export async function getJourney(db: Queryable): Promise<Journey> {
  const [periods, locations, visits, events, segments] = await Promise.all([
    listPeriods(db),
    db.query<Location>(`SELECT ${LOCATION_COLUMNS} FROM locations l ORDER BY l.id`).then((r) => r.rows),
    db
      .query<Visit>(
        `SELECT v.id, v.location_id AS "locationId", v.label, v.date, v.date_label AS "dateLabel",
          coalesce((SELECT array_agg(e.id ORDER BY e.display_order) FROM historical_events e WHERE e.visit_id = v.id), '{}') AS "eventIds"
         FROM location_visits v ORDER BY v.earliest NULLS LAST, v.id`,
      )
      .then((r) => r.rows),
    db.query<EventSummary>(`${EVENT_SUMMARY_SQL} ORDER BY e.display_order`).then((r) => r.rows),
    listAllSegments(db),
  ]);
  return { periods, locations, visits, events, segments };
}

async function listAllSegments(db: Queryable, geometryClass?: string): Promise<Segment[]> {
  const { rows } = await db.query<Segment>(
    `SELECT s.id, s.departure_event_id AS "fromEventId", s.arrival_event_id AS "toEventId",
       s.geometry_class AS "geometryClass", s.coordinates, s.method, s.note,
       coalesce((SELECT array_agg(ss.source_id ORDER BY ss.source_id) FROM segment_sources ss WHERE ss.segment_id = s.id), '{}') AS "sourceIds"
     FROM journey_segments s JOIN historical_events d ON d.id = s.departure_event_id
     ${geometryClass ? 'WHERE s.geometry_class = $1' : ''}
     ORDER BY d.display_order, s.id`,
    geometryClass ? [geometryClass] : [],
  );
  return rows;
}

export async function listSegments(db: Queryable, q: { geometryClass?: string; limit: number; offset: number }) {
  const all = await listAllSegments(db, q.geometryClass);
  return { items: all.slice(q.offset, q.offset + q.limit), total: all.length };
}

export async function getLocation(db: Queryable, id: string) {
  const { rows } = await db.query<Location>(`SELECT ${LOCATION_COLUMNS} FROM locations l WHERE l.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', `No location "${id}".`);
  const visits = await db.query<Visit>(
    `SELECT v.id, v.location_id AS "locationId", v.label, v.date, v.date_label AS "dateLabel",
       coalesce((SELECT array_agg(e.id ORDER BY e.display_order) FROM historical_events e WHERE e.visit_id = v.id), '{}') AS "eventIds"
     FROM location_visits v WHERE v.location_id = $1 ORDER BY v.earliest NULLS LAST, v.id`,
    [id],
  );
  const events = await db.query<EventSummary>(`${EVENT_SUMMARY_SQL} WHERE el.location_id = $1 ORDER BY e.display_order`, [id]);
  return { ...rows[0], visits: visits.rows, events: events.rows };
}

export async function listEvents(
  db: Queryable,
  q: { period?: string; region?: string; location?: string; from?: number; to?: number; q?: string; limit: number; offset: number },
) {
  const cond: string[] = [];
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (q.period) cond.push(`EXISTS (SELECT 1 FROM event_periods ep WHERE ep.event_id = e.id AND ep.period_id = ${p(q.period)})`);
  if (q.region) cond.push(`l.region = ${p(q.region)}`);
  if (q.location) cond.push(`el.location_id = ${p(q.location)}`);
  // Interval overlap with the requested years (uncertain dates match if they could fall inside).
  if (q.from !== undefined) cond.push(`e.latest >= make_date(${p(q.from)}::int, 1, 1)`);
  if (q.to !== undefined) cond.push(`e.earliest <= make_date(${p(q.to)}::int, 12, 31)`);
  if (q.q) cond.push(`(e.title ILIKE ${p(`%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)} OR e.summary ILIKE $${params.length})`);
  const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
  const total = await db.query<{ n: string }>(
    `SELECT count(*) AS n FROM historical_events e
     LEFT JOIN event_locations el ON el.event_id = e.id AND el.role = 'primary'
     LEFT JOIN locations l ON l.id = el.location_id ${where}`,
    params,
  );
  const { rows } = await db.query<EventSummary>(
    `${EVENT_SUMMARY_SQL} ${where} ORDER BY e.display_order LIMIT ${p(q.limit)} OFFSET ${p(q.offset)}`,
    params,
  );
  return { items: rows, total: Number(total.rows[0]?.n ?? 0) };
}

export async function getEvent(db: Queryable, id: string): Promise<EventDetail> {
  const { rows } = await db.query<EventSummary & { significance: string; narrative: string[] }>(
    `SELECT x.*, e.significance, e.narrative FROM (${EVENT_SUMMARY_SQL} WHERE e.id = $1) x JOIN historical_events e ON e.id = x.id`,
    [id],
  );
  const ev = rows[0];
  if (!ev) throw new HttpError(404, 'NOT_FOUND', `No event "${id}".`);
  const [location, works, citations, variants] = await Promise.all([
    ev.locationId
      ? db.query<Location>(`SELECT ${LOCATION_COLUMNS} FROM locations l WHERE l.id = $1`, [ev.locationId]).then((r) => r.rows[0] ?? null)
      : Promise.resolve(null),
    db
      .query<{ id: string; title: string; relation: 'written' | 'published' | 'discussed' | 'context' }>(
        `SELECT w.id, w.title, elw.relation FROM event_literary_works elw JOIN literary_works w ON w.id = elw.work_id
         WHERE elw.event_id = $1 ORDER BY w.title, elw.relation`,
        [id],
      )
      .then((r) => r.rows),
    db
      .query<{ c: Citation }>(
        `SELECT ${CITATION_JSON('es')} AS c FROM event_sources es JOIN historical_sources hs ON hs.id = es.source_id
         WHERE es.event_id = $1 ORDER BY es.position`,
        [id],
      )
      .then((r) => r.rows.map((x) => x.c)),
    db
      .query(
        `SELECT v.claim_key AS "claimKey", v.alternative_text AS alternative, v.source_id AS "sourceId", hs.title AS "sourceTitle",
           v.locator, v.review_note AS note
         FROM historical_claim_variants v JOIN historical_sources hs ON hs.id = v.source_id WHERE v.event_id = $1 ORDER BY v.claim_key, v.source_id`,
        [id],
      )
      .then((r) => r.rows),
  ]);
  return { ...ev, location, works, citations, variants };
}

/* ---------- Works ---------- */

const WORK_SUMMARY_COLUMNS = `w.id, w.title, w.english_title AS "englishTitle", w.genre, w.date, w.date_label AS "dateLabel", w.summary, w.themes`;

export async function listWorks(db: Queryable, q: { genre?: string; q?: string; limit: number; offset: number }) {
  const cond: string[] = [];
  const params: unknown[] = [];
  if (q.genre) {
    params.push(q.genre);
    cond.push(`w.genre = $${params.length}`);
  }
  if (q.q) {
    params.push(`%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
    cond.push(`(w.title ILIKE $${params.length} OR w.english_title ILIKE $${params.length} OR w.summary ILIKE $${params.length})`);
  }
  const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
  const total = await db.query<{ n: string }>(`SELECT count(*) AS n FROM literary_works w ${where}`, params);
  params.push(q.limit, q.offset);
  const { rows } = await db.query<WorkSummary>(
    `SELECT ${WORK_SUMMARY_COLUMNS} FROM literary_works w ${where}
     ORDER BY CASE w.genre WHEN 'novel' THEN 0 WHEN 'poem' THEN 1 ELSE 2 END, w.earliest, w.id
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { items: rows, total: Number(total.rows[0]?.n ?? 0) };
}

export async function getWork(db: Queryable, id: string): Promise<WorkDetail> {
  const { rows } = await db.query<WorkSummary & { context: string[]; significance: string; characters: WorkDetail['characters'] }>(
    `SELECT ${WORK_SUMMARY_COLUMNS}, w.context, w.significance, w.characters FROM literary_works w WHERE w.id = $1`,
    [id],
  );
  const work = rows[0];
  if (!work) throw new HttpError(404, 'NOT_FOUND', `No work "${id}".`);
  const [sections, editions, citations, relatedEvents] = await Promise.all([
    db
      .query(`SELECT id, number, label, title, summary, locator FROM work_sections WHERE work_id = $1 ORDER BY number`, [id])
      .then((r) => r.rows),
    db
      .query(
        `SELECT ed.id, ed.language, ed.title, ed.translator, ed.year, ed.rights, ed.source_id AS "sourceId",
           hs.title AS "sourceTitle", ed.url, ed.full_text AS text
         FROM literary_editions ed JOIN historical_sources hs ON hs.id = ed.source_id WHERE ed.work_id = $1 ORDER BY ed.position`,
        [id],
      )
      .then((r) => r.rows),
    db
      .query<{ c: Citation }>(
        `SELECT ${CITATION_JSON('ws')} AS c FROM work_sources ws JOIN historical_sources hs ON hs.id = ws.source_id
         WHERE ws.work_id = $1 ORDER BY ws.position`,
        [id],
      )
      .then((r) => r.rows.map((x) => x.c)),
    db
      .query(
        `SELECT DISTINCT e.id, e.title, e.date_label AS "dateLabel", e.display_order FROM event_literary_works elw
         JOIN historical_events e ON e.id = elw.event_id WHERE elw.work_id = $1 ORDER BY e.display_order`,
        [id],
      )
      .then((r) => r.rows.map(({ display_order: _d, ...x }) => x)),
  ]);
  return { ...work, sections, editions, citations, relatedEvents } as WorkDetail;
}

/* ---------- Study ---------- */

export async function listGuides(db: Queryable, q: { work?: string; limit: number; offset: number }) {
  const params: unknown[] = [];
  let where = '';
  if (q.work) {
    params.push(q.work);
    where = `WHERE g.work_id = $1`;
  }
  const total = await db.query<{ n: string }>(`SELECT count(*) AS n FROM study_guides g ${where}`, params);
  params.push(q.limit, q.offset);
  const { rows } = await db.query<StudyGuide>(
    `SELECT g.id, g.title, g.topic, g.work_id AS "workId", g.summary,
       coalesce((SELECT json_agg(json_build_object(
          'id', s.id, 'kind', s.kind, 'heading', s.heading, 'body', s.body, 'author', s.author,
          'citations', coalesce((SELECT json_agg(${CITATION_JSON('gs')} ORDER BY gs.position)
                        FROM guide_sources gs JOIN historical_sources hs ON hs.id = gs.source_id
                        WHERE gs.guide_id = s.guide_id AND gs.section_id = s.id), '[]'::json)
        ) ORDER BY s.position) FROM guide_sections s WHERE s.guide_id = g.id), '[]'::json) AS sections
     FROM study_guides g ${where} ORDER BY g.position LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { items: rows, total: Number(total.rows[0]?.n ?? 0) };
}

export async function listQuizzes(db: Queryable, contentVersion: string): Promise<QuizSummary[]> {
  const { rows } = await db.query(
    `SELECT q.id, q.title, q.topic, q.description, (SELECT count(*)::int FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS "questionCount"
     FROM quizzes q ORDER BY q.position`,
  );
  return rows.map((r) => ({ ...r, contentVersion }));
}

/** Public quiz: never selects `correct` or identification answers. */
export async function getQuiz(db: Queryable, id: string, contentVersion: string): Promise<PublicQuiz> {
  const { rows } = await db.query(
    `SELECT q.id, q.title, q.topic, q.description,
       coalesce((SELECT json_agg(json_build_object(
         'id', qq.id, 'kind', qq.kind, 'prompt', qq.prompt, 'points', qq.points,
         'options', CASE WHEN qq.kind = 'mcq' THEN (SELECT json_agg(json_build_object('id', o.id, 'label', o.label) ORDER BY o.position)
                         FROM quiz_options o WHERE o.quiz_id = qq.quiz_id AND o.question_id = qq.id) ELSE NULL END
       ) ORDER BY qq.position) FROM quiz_questions qq WHERE qq.quiz_id = q.id), '[]'::json) AS questions
     FROM quizzes q WHERE q.id = $1`,
    [id],
  );
  const quiz = rows[0];
  if (!quiz) throw new HttpError(404, 'NOT_FOUND', `No quiz "${id}".`);
  return { ...quiz, questionCount: quiz.questions.length, contentVersion };
}

interface KeyRow {
  id: string;
  kind: 'mcq' | 'identification';
  points: number;
  explanation: string;
  options: { id: string; label: string; correct: boolean }[] | null;
  accepted: { answer: string; normalized: string }[] | null;
  citations: Citation[];
}

/** Authoritative scoring. Score and denominator come only from stored questions. */
export async function evaluateQuiz(db: Queryable, id: string, req: EvaluateRequest, contentVersion: string): Promise<EvaluateResponse> {
  if (req.contentVersion !== contentVersion) {
    throw new HttpError(409, 'CONTENT_VERSION_MISMATCH', 'This quiz has been updated. Reload to get the current questions; your answers are kept.', [
      { path: 'contentVersion', message: `current version is ${contentVersion}` },
    ]);
  }
  const { rows } = await db.query<KeyRow>(
    `SELECT qq.id, qq.kind, qq.points, qq.explanation,
       (SELECT json_agg(json_build_object('id', o.id, 'label', o.label, 'correct', o.correct) ORDER BY o.position)
          FROM quiz_options o WHERE o.quiz_id = qq.quiz_id AND o.question_id = qq.id) AS options,
       (SELECT json_agg(json_build_object('answer', a.accepted_answer, 'normalized', a.normalized_answer) ORDER BY a.position)
          FROM identification_answers a WHERE a.quiz_id = qq.quiz_id AND a.question_id = qq.id) AS accepted,
       coalesce((SELECT json_agg(${CITATION_JSON('qs')} ORDER BY qs.position) FROM question_sources qs
          JOIN historical_sources hs ON hs.id = qs.source_id WHERE qs.quiz_id = qq.quiz_id AND qs.question_id = qq.id), '[]'::json) AS citations
     FROM quiz_questions qq WHERE qq.quiz_id = $1 ORDER BY qq.position`,
    [id],
  );
  if (!rows.length) throw new HttpError(404, 'NOT_FOUND', `No quiz "${id}".`);

  const byId = new Map(rows.map((r) => [r.id, r]));
  const seen = new Set<string>();
  const problems: { path: string; message: string }[] = [];
  req.answers.forEach((a, i) => {
    const q = byId.get(a.questionId);
    if (seen.has(a.questionId)) problems.push({ path: `answers.${i}.questionId`, message: 'duplicate question' });
    seen.add(a.questionId);
    if (!q) return problems.push({ path: `answers.${i}.questionId`, message: 'question does not belong to this quiz' });
    if (q.kind === 'mcq' && a.optionId === undefined) problems.push({ path: `answers.${i}`, message: 'multiple-choice answer requires optionId' });
    if (q.kind === 'identification' && a.text === undefined) problems.push({ path: `answers.${i}`, message: 'identification answer requires text' });
    if (q.kind === 'mcq' && a.optionId !== undefined && !q.options?.some((o) => o.id === a.optionId))
      problems.push({ path: `answers.${i}.optionId`, message: 'option does not belong to this question' });
  });
  if (req.mode === 'single' && req.answers.length !== 1) problems.push({ path: 'answers', message: 'single mode checks exactly one answer' });
  if (problems.length) throw new HttpError(400, 'INVALID_REQUEST', 'Submitted answers are invalid.', problems);

  const answers = new Map(req.answers.map((a) => [a.questionId, a]));
  // Full mode scores every question (unanswered = incorrect); single mode scores only the submitted one.
  const scored = req.mode === 'full' ? rows : rows.filter((r) => answers.has(r.id));
  const items = scored.map((q) => {
    const a = answers.get(q.id);
    let correct: boolean;
    let acceptedAnswer: string;
    if (q.kind === 'mcq') {
      const right = q.options?.find((o) => o.correct);
      acceptedAnswer = right?.label ?? '';
      correct = !!a?.optionId && a.optionId === right?.id;
    } else {
      acceptedAnswer = q.accepted?.[0]?.answer ?? '';
      const given = a?.text !== undefined ? normalizeAnswer(a.text) : null;
      correct = given !== null && given.length > 0 && !!q.accepted?.some((x) => x.normalized === given);
    }
    const answered = !!a && (a.optionId !== undefined || (a.text !== undefined && a.text.trim().length > 0));
    return {
      questionId: q.id,
      answered,
      correct,
      pointsAwarded: correct ? q.points : 0,
      points: q.points,
      acceptedAnswer,
      explanation: q.explanation,
      citations: q.citations,
    };
  });
  return {
    quizId: id,
    contentVersion,
    mode: req.mode,
    items,
    score: items.reduce((s, i) => s + i.pointsAwarded, 0),
    possible: items.reduce((s, i) => s + i.points, 0),
    answered: items.filter((i) => i.answered).length,
    total: rows.length,
  };
}

/* ---------- Dilemmas ---------- */

export async function listDilemmas(db: Queryable): Promise<DilemmaSummary[]> {
  const { rows } = await db.query(`SELECT id, title, setting, summary FROM dilemma_scenarios ORDER BY position`);
  return rows;
}

export async function getDilemma(db: Queryable, id: string): Promise<DilemmaDetail> {
  const { rows } = await db.query(
    `SELECT d.id, d.title, d.setting, d.summary, d.context, d.start_node_id AS "startNodeId", d.actual_history AS "actualHistory",
       d.disclaimer, d.version,
       coalesce((SELECT json_agg(json_build_object('id', n.id, 'title', n.title, 'narrative', n.narrative,
          'reflection', n.reflection, 'terminal', n.terminal) ORDER BY n.position) FROM dilemma_nodes n WHERE n.scenario_id = d.id), '[]'::json) AS nodes,
       coalesce((SELECT json_agg(json_build_object('id', c.id, 'fromNodeId', c.from_node_id, 'toNodeId', c.to_node_id,
          'label', c.label, 'consequence', c.hypothetical_consequence) ORDER BY c.position) FROM dilemma_choices c WHERE c.scenario_id = d.id), '[]'::json) AS choices,
       coalesce((SELECT json_agg(${CITATION_JSON('ss')} ORDER BY ss.position) FROM scenario_sources ss
          JOIN historical_sources hs ON hs.id = ss.source_id WHERE ss.scenario_id = d.id), '[]'::json) AS citations
     FROM dilemma_scenarios d WHERE d.id = $1`,
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', `No dilemma "${id}".`);
  return rows[0];
}

/* ---------- References ---------- */

export async function listReferences(db: Queryable, q: { type?: string; q?: string; limit: number; offset: number }) {
  const cond: string[] = [];
  const params: unknown[] = [];
  if (q.type) {
    params.push(q.type);
    cond.push(`s.type = $${params.length}`);
  }
  if (q.q) {
    params.push(q.q);
    // Bounded search: full-text match plus a substring fallback on title/author.
    cond.push(
      `(s.search @@ plainto_tsquery('simple', $${params.length}) OR s.title ILIKE '%' || $${params.length} || '%' OR s.author ILIKE '%' || $${params.length} || '%')`,
    );
  }
  const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
  const total = await db.query<{ n: string }>(`SELECT count(*) AS n FROM historical_sources s ${where}`, params);
  params.push(q.limit, q.offset);
  const { rows } = await db.query<Reference>(
    `SELECT s.id, s.type, s.title, s.author, s.publisher, s.year, s.url, to_char(s.accessed, 'YYYY-MM-DD') AS accessed, s.rights, s.notes,
       array_remove(ARRAY[
         CASE WHEN EXISTS (SELECT 1 FROM event_sources x WHERE x.source_id = s.id) OR EXISTS (SELECT 1 FROM segment_sources x WHERE x.source_id = s.id) THEN 'journey' END,
         CASE WHEN EXISTS (SELECT 1 FROM work_sources x WHERE x.source_id = s.id) OR EXISTS (SELECT 1 FROM literary_editions x WHERE x.source_id = s.id) THEN 'works' END,
         CASE WHEN EXISTS (SELECT 1 FROM guide_sources x WHERE x.source_id = s.id) OR EXISTS (SELECT 1 FROM question_sources x WHERE x.source_id = s.id) THEN 'study' END,
         CASE WHEN EXISTS (SELECT 1 FROM scenario_sources x WHERE x.source_id = s.id) THEN 'dilemmas' END,
         CASE WHEN s.type IN ('dataset', 'software', 'font') THEN 'site' END
       ], NULL) AS "usedFor"
     FROM historical_sources s ${where}
     ORDER BY CASE s.type WHEN 'primary' THEN 0 WHEN 'secondary' THEN 1 WHEN 'institutional' THEN 2 ELSE 3 END, s.title, s.id
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { items: rows, total: Number(total.rows[0]?.n ?? 0) };
}
