import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildRouteGeometry } from '../../src/content/geometry.js';
import { CONTENT_DIR, ContentError, loadRelease } from '../../src/content/load.js';

describe('route geometry', () => {
  it('unwraps longitudes across the antimeridian', () => {
    const line = buildRouteGeometry([
      [139.64, 35.44],
      [-122.42, 37.77],
    ]);
    for (let i = 1; i < line.length; i++)
      expect(Math.abs(line[i]![0] - line[i - 1]![0])).toBeLessThan(180);
    expect(line.at(-1)![0]).toBeCloseTo(237.58, 1);
  });
  it('keeps endpoints exact', () => {
    const line = buildRouteGeometry([
      [2.17, 41.39],
      [-3.7, 40.42],
    ]);
    expect(line[0]).toEqual([2.17, 41.39]);
    expect(line.at(-1)).toEqual([-3.7, 40.42]);
  });
});

describe('content release', () => {
  let tmp: string | null = null;
  afterEach(() => {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
    tmp = null;
  });
  function copy() {
    tmp = mkdtempSync(join(tmpdir(), 'rizal-content-'));
    cpSync(CONTENT_DIR, tmp, { recursive: true });
    return tmp;
  }
  function problemsFor(dir: string): string[] {
    try {
      loadRelease(dir);
      return [];
    } catch (e) {
      if (e instanceof ContentError) return e.problems.map((p) => `${p.file}: ${p.message}`);
      throw e;
    }
  }

  it('the committed content is valid', () => {
    const r = loadRelease();
    expect(r.events.length).toBeGreaterThan(30);
    expect(r.works).toHaveLength(5);
  });

  it('every period has reviewed or sourced content', () => {
    const r = loadRelease();
    for (const p of r.periods) expect(r.events.some((e) => e.periods.includes(p.id))).toBe(true);
  });

  it('the reviewed release has only reviewed or explicitly disputed events', () => {
    const r = loadRelease();
    expect(r.release.status).toBe('reviewed');
    for (const e of r.events) expect(['reviewed', 'disputed']).toContain(e.status);
    for (const e of r.events.filter((x) => x.status === 'disputed'))
      expect(e.variants?.length ?? 0).toBeGreaterThan(0);
  });

  it('every novel chapter has a summary located in the cited translation', () => {
    const r = loadRelease();
    for (const id of ['noli-me-tangere', 'el-filibusterismo']) {
      const w = r.works.find((x) => x.id === id)!;
      expect(w.sections.length).toBe(id === 'noli-me-tangere' ? 64 : 39);
      for (const s of w.sections) {
        expect(s.summary, `${id} ${s.number}`).toBeTruthy();
        expect(s.locator, `${id} ${s.number}`).toMatch(/^(Ch\. [IVXL]+|Epilogue), l\. \d+$/);
      }
    }
  });

  it('rejects citations to unknown sources', () => {
    const dir = copy();
    const f = join(dir, 'events.yaml');
    writeFileSync(
      f,
      readFileSync(f, 'utf8').replace(
        'source: nhcp-marker, locator: marker text, claim: birth date',
        'source: made-up, locator: x, claim: y',
      ),
    );
    expect(problemsFor(dir).join('\n')).toMatch(/unknown source "made-up"/);
  });

  it('rejects an MCQ with two correct answers', () => {
    const dir = copy();
    const f = join(dir, 'quizzes/life-and-travels.yaml');
    writeFileSync(
      f,
      readFileSync(f, 'utf8').replace(
        '{ id: b, label: 30 December 1861 }',
        '{ id: b, label: 30 December 1861, correct: true }',
      ),
    );
    expect(problemsFor(dir).join('\n')).toMatch(/exactly one correct option/);
  });

  it('rejects unreachable dilemma nodes and unlabelled hypothetical outcomes', () => {
    const dir = copy();
    const f = join(dir, 'dilemmas/singapore-1896.yaml');
    let s = readFileSync(f, 'utf8');
    s = s.replace(/ {2}- \{ id: remain,.*\n/, '');
    s = s.replace('"Hypothetical outcome: you are safe for now', '"Outcome: you are safe for now');
    writeFileSync(f, s);
    const p = problemsFor(dir).join('\n');
    expect(p).toMatch(/unreachable nodes: stay-aboard/);
    expect(p).toMatch(/must label its outcome as hypothetical/);
  });

  it('rejects editorial order that contradicts determinate dates', () => {
    const dir = copy();
    const f = join(dir, 'events.yaml');
    writeFileSync(
      f,
      readFileSync(f, 'utf8').replace(
        'date: { start: { year: 1861, month: 6, day: 19 }, precision: day }',
        'date: { start: { year: 1899 }, precision: year }',
      ),
    );
    expect(problemsFor(dir).join('\n')).toMatch(/determinately earlier/);
  });

  it('blocks unreviewed events from a reviewed release', () => {
    const dir = copy();
    const f = join(dir, 'events.yaml');
    // The shipped release is reviewed; demote one event to show the gate still applies.
    writeFileSync(f, readFileSync(f, 'utf8').replace('  status: reviewed', '  status: sourced'));
    expect(problemsFor(dir).join('\n')).toMatch(/reviewed release cannot contain unreviewed/);
  });
});
