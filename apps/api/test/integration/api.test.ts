import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import {
  envelope,
  eventDetailSchema,
  evaluateResponseSchema,
  journeySchema,
  publicQuizSchema,
  workDetailSchema,
} from '@rizal/contracts';
import { createApp } from '../../src/app.js';
import { loadRelease } from '../../src/content/load.js';
import { createPool } from '../../src/db/pool.js';
import { testEnv } from './env.js';

const { api: apiUrl } = testEnv();
const db = createPool(apiUrl);
const release = loadRelease();
const VERSION = release.release.version;
const ORIGIN = 'http://localhost:5173';
const config = {
  ALLOWED_ORIGINS: [ORIGIN],
  TRUST_PROXY_HOPS: 0,
  RATE_LIMIT_READ_PER_MIN: 10_000,
  RATE_LIMIT_EVALUATE_PER_MIN: 10_000,
  NODE_ENV: 'test' as const,
};
const app = createApp({ db, config });

afterAll(() => db.end());

describe('health', () => {
  it('liveness does not touch the database or reveal configuration', async () => {
    const res = await request(app).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
  it('readiness reports the content version', async () => {
    const res = await request(app).get('/ready').expect(200);
    expect(res.body.contentVersion).toBe(VERSION);
  });
});

describe('journey and events', () => {
  it('returns a schema-valid journey bootstrap with every published event', async () => {
    const res = await request(app).get('/api/v1/journey').expect(200);
    const body = envelope(journeySchema).parse(res.body);
    expect(body.data.events).toHaveLength(release.events.length);
    expect(body.meta).toMatchObject({ contentVersion: VERSION, source: 'api', releaseStatus: 'reviewed' });
    expect(res.headers['cache-control']).toContain('max-age=60');
    expect(res.headers.etag).toBeTruthy();
  });

  it('matches the committed public snapshot exactly (same release, same code path)', async () => {
    const res = await request(app).get('/api/v1/journey').expect(200);
    const snapshot = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../web/public/content/v1/journey.json'), 'utf8'));
    expect(res.body.data).toEqual(snapshot.data);
  });

  it('never assigns invented coordinates to events without a known place', async () => {
    const res = await request(app).get('/api/v1/events/visit-to-blumentritt-1887').expect(200);
    const ev = envelope(eventDetailSchema).parse(res.body).data;
    expect(ev.locationId).toBeNull();
    expect(ev.location).toBeNull();
  });

  it('exposes alternative accounts for disputed claims', async () => {
    const res = await request(app).get('/api/v1/events/arrest-at-sea-1896').expect(200);
    const ev = envelope(eventDetailSchema).parse(res.body).data;
    expect(ev.verificationStatus).toBe('disputed');
    expect(ev.variants[0]?.alternative).toMatch(/Suez/);
    expect(ev.citations[0]?.excerpt).toMatch(/Port Said/);
  });

  it('labels year-only dates without inventing a day', async () => {
    const res = await request(app).get('/api/v1/events/noli-printed-berlin-1887').expect(200);
    expect(res.body.data.dateLabel).toBe('1887');
    expect(res.body.data.earliest).toBe('1887-01-01');
    expect(res.body.data.latest).toBe('1887-12-31');
  });

  it('filters by region and period with interval-overlap year filters and total metadata', async () => {
    const res = await request(app).get('/api/v1/events').query({ region: 'americas' }).expect(200);
    expect(res.body.data.map((e: { id: string }) => e.id)).toEqual(['san-francisco-1888', 'crossing-america-1888']);
    expect(res.body.meta.total).toBe(2);
    const years = await request(app).get('/api/v1/events').query({ from: 1892, to: 1892 }).expect(200);
    expect(years.body.data.map((e: { id: string }) => e.id)).toContain('dapitan-exile-years');
  });

  it('returns an empty list as success', async () => {
    const res = await request(app).get('/api/v1/events').query({ q: 'no-such-thing-zzz' }).expect(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.total).toBe(0);
  });

  it('treats search wildcards literally', async () => {
    const res = await request(app).get('/api/v1/events').query({ q: '%' }).expect(200);
    expect(res.body.meta.total).toBe(0);
  });

  it('rejects unsupported parameters and malformed ids with 400, unknown ids with 404', async () => {
    await request(app).get('/api/v1/events').query({ sort: 'title' }).expect(400);
    await request(app).get('/api/v1/events').query({ limit: 1000 }).expect(400);
    await request(app).get('/api/v1/events/Not_A_Slug').expect(400);
    const res = await request(app).get('/api/v1/events/no-such-event').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toMatch(/stack|select|relation/i);
  });

  it('paginates segments and never implies a segment for every pair', async () => {
    const res = await request(app).get('/api/v1/journey-segments').query({ limit: 5 }).expect(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta.total).toBe(release.segments.length);
    expect(release.segments.length).toBeLessThan(release.events.length - 1);
  });

  it('unwraps the trans-Pacific route instead of sweeping across the map', async () => {
    const res = await request(app).get('/api/v1/journey-segments').query({ limit: 100 }).expect(200);
    const pacific = res.body.data.find((s: { id: string }) => s.id === 'yokohama-to-san-francisco-1888');
    const lngs = pacific.coordinates.map((c: number[]) => c[0]);
    for (let i = 1; i < lngs.length; i++) expect(Math.abs(lngs[i] - lngs[i - 1])).toBeLessThan(180);
    expect(Math.max(...lngs)).toBeGreaterThan(180);
  });
});

describe('works, guides, dilemmas, references', () => {
  it('serves all five required works with lawful editions', async () => {
    const res = await request(app).get('/api/v1/works').expect(200);
    expect(res.body.data.map((w: { id: string }) => w.id).sort()).toEqual(
      ['el-filibusterismo', 'filipinas-dentro-de-cien-anos', 'mi-ultimo-adios', 'noli-me-tangere', 'sobre-la-indolencia'].sort(),
    );
    const poem = envelope(workDetailSchema).parse((await request(app).get('/api/v1/works/mi-ultimo-adios').expect(200)).body).data;
    expect(poem.editions.map((e) => e.language)).toEqual(['es', 'en', 'tl']);
    expect(poem.editions[0]?.text).toHaveLength(14);
    for (const e of poem.editions) expect(e.rights).toMatch(/public domain/i);
  });

  it('filters works by genre', async () => {
    const res = await request(app).get('/api/v1/works').query({ genre: 'essay' }).expect(200);
    expect(res.body.data).toHaveLength(2);
  });

  it('returns guides with citations and a dilemma graph with disclaimer', async () => {
    const guides = await request(app).get('/api/v1/study-guides').expect(200);
    expect(guides.body.data.length).toBeGreaterThan(0);
    const d = await request(app).get('/api/v1/dilemmas/singapore-1896').expect(200);
    expect(d.body.data.disclaimer).toMatch(/hypothetical/i);
    expect(d.body.data.nodes.some((n: { id: string }) => n.id === d.body.data.startNodeId)).toBe(true);
  });

  it('searches references and reports where each is used', async () => {
    const res = await request(app).get('/api/v1/references').query({ q: 'Craig' }).expect(200);
    const craig = res.body.data.find((r: { id: string }) => r.id === 'craig-1913');
    expect(craig.usedFor).toEqual(expect.arrayContaining(['journey', 'works', 'study', 'dilemmas']));
    const fonts = await request(app).get('/api/v1/references').query({ type: 'font' }).expect(200);
    expect(fonts.body.data).toHaveLength(3);
  });
});

describe('quiz evaluation', () => {
  const url = '/api/v1/quizzes/life-and-travels/evaluate';
  const post = (body: unknown) => request(app).post(url).set('Content-Type', 'application/json').send(JSON.stringify(body));

  it('public quiz never exposes answer keys', async () => {
    const res = await request(app).get('/api/v1/quizzes/life-and-travels').expect(200);
    publicQuizSchema.parse(res.body.data);
    expect(JSON.stringify(res.body)).not.toMatch(/"correct"|accepted|normalized/);
  });

  it('scores a correct MCQ and a curated identification alias regardless of case and spacing', async () => {
    const res = await post({
      contentVersion: VERSION,
      mode: 'full',
      answers: [
        { questionId: 'birth-date', optionId: 'a' },
        { questionId: 'passport-name', text: '  jose   MERCADO ' },
      ],
    }).expect(200);
    const r = evaluateResponseSchema.parse(res.body.data);
    expect(r.score).toBe(2);
    // Denominator comes from stored questions; unanswered count as incorrect in full mode.
    expect(r.possible).toBe(9);
    expect(r.total).toBe(9);
    expect(r.answered).toBe(2);
    expect(r.items.find((i) => i.questionId === 'exile-place')).toMatchObject({ answered: false, correct: false });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('does not accept near-miss identification answers', async () => {
    const res = await post({ contentVersion: VERSION, mode: 'single', answers: [{ questionId: 'passport-name', text: 'Jose Mercad' }] }).expect(200);
    expect(res.body.data.items[0].correct).toBe(false);
    expect(res.body.data.items[0].acceptedAnswer).toBe('Jose Mercado');
  });

  it('single mode scores only the submitted question', async () => {
    const res = await post({ contentVersion: VERSION, mode: 'single', answers: [{ questionId: 'noli-printed', optionId: 'c' }] }).expect(200);
    expect(res.body.data).toMatchObject({ mode: 'single', score: 1, possible: 1, total: 9 });
  });

  it('rejects duplicate, foreign and mismatched answers', async () => {
    await post({ contentVersion: VERSION, mode: 'full', answers: [{ questionId: 'birth-date', optionId: 'a' }, { questionId: 'birth-date', optionId: 'b' }] }).expect(400);
    await post({ contentVersion: VERSION, mode: 'full', answers: [{ questionId: 'simoun', optionId: 'b' }] }).expect(400);
    await post({ contentVersion: VERSION, mode: 'full', answers: [{ questionId: 'birth-date', optionId: 'z' }] }).expect(400);
    await post({ contentVersion: VERSION, mode: 'full', answers: [{ questionId: 'birth-date', text: 'a' }] }).expect(400);
    await post({ contentVersion: VERSION, mode: 'single', answers: [] }).expect(400);
  });

  it('rejects a forged score or correctness field', async () => {
    const res = await post({ contentVersion: VERSION, mode: 'full', answers: [], score: 9 }).expect(400);
    expect(res.body.error.code).toBe('INVALID_REQUEST');
    await post({ contentVersion: VERSION, mode: 'full', answers: [{ questionId: 'birth-date', optionId: 'b', correct: true }] }).expect(400);
  });

  it('returns 409 for an outdated content version', async () => {
    const res = await post({ contentVersion: 'old', mode: 'full', answers: [] }).expect(409);
    expect(res.body.error.code).toBe('CONTENT_VERSION_MISMATCH');
  });

  it('returns 413 for oversized bodies and 400 for invalid JSON', async () => {
    await request(app).post(url).set('Content-Type', 'application/json').send(`{"x":"${'a'.repeat(20_000)}"}`).expect(413);
    await request(app).post(url).set('Content-Type', 'application/json').send('{not json').expect(400);
  });
});

describe('security and transport', () => {
  it('sets secure headers and hides the framework', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('allows only configured browser origins without credentials', async () => {
    const ok = await request(app).get('/api/v1/periods').set('Origin', ORIGIN);
    expect(ok.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(ok.headers['access-control-allow-credentials']).toBeUndefined();
    const bad = await request(app).get('/api/v1/periods').set('Origin', 'https://evil.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('has no content-write endpoints', async () => {
    await request(app).post('/api/v1/events').send({}).expect(404);
    await request(app).delete('/api/v1/events/birth-in-calamba').expect(404);
  });

  it('rate limits evaluation separately', async () => {
    const url = '/api/v1/quizzes/life-and-travels/evaluate';
    const limited = createApp({ db, config: { ...config, RATE_LIMIT_EVALUATE_PER_MIN: 2 } });
    const body = JSON.stringify({ contentVersion: VERSION, mode: 'full', answers: [] });
    for (let i = 0; i < 2; i++) await request(limited).post(url).set('Content-Type', 'application/json').send(body).expect(200);
    const res = await request(limited).post(url).set('Content-Type', 'application/json').send(body).expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    await request(limited).get('/api/v1/periods').expect(200);
  });
});
