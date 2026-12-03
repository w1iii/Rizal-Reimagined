import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import {
  analyzeDilemmaGraph,
  compareParts,
  dateBounds,
  formatHistoricalDate,
  normalizeAnswer,
} from '@rizal/contracts';
import {
  dilemmaInput,
  eventInput,
  guideInput,
  locationInput,
  periodInput,
  quizInput,
  releaseInput,
  sectionInput,
  segmentInput,
  sourceInput,
  visitInput,
  workInput,
  type CitationInput,
} from './schema.js';
import { buildRouteGeometry } from './geometry.js';

export const CONTENT_DIR = resolve(import.meta.dirname, '../../../../content');

export interface Problem {
  file: string;
  message: string;
}

export class ContentError extends Error {
  constructor(readonly problems: Problem[]) {
    super(`Content validation failed with ${problems.length} problem(s):\n` + problems.map((p) => `  ${p.file}: ${p.message}`).join('\n'));
  }
}

function readYaml(file: string): unknown {
  try {
    return parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new ContentError([{ file, message: e instanceof Error ? e.message.split('\n')[0]! : String(e) }]);
  }
}

function listYaml(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml') && !f.endsWith('.sections.yaml'))
    .sort()
    .map((f) => join(dir, f));
}

/** Loads, validates and normalizes the whole content release. Throws ContentError on any problem. */
export function loadRelease(dir = CONTENT_DIR) {
  const problems: Problem[] = [];
  const warnings: Problem[] = [];

  function parseWith<S extends z.ZodTypeAny>(schema: S, value: unknown, file: string): z.infer<S> | null {
    const r = schema.safeParse(value);
    if (r.success) return r.data;
    for (const issue of r.error.issues) problems.push({ file, message: `${issue.path.join('.') || '(root)'}: ${issue.message}` });
    return null;
  }
  function parseList<S extends z.ZodTypeAny>(schema: S, file: string): z.infer<S>[] {
    const raw = readYaml(file);
    if (!Array.isArray(raw)) {
      problems.push({ file, message: 'expected a list' });
      return [];
    }
    return raw.map((item, i) => parseWith(schema, item, `${file}[${i}]`)).filter((x): x is z.infer<S> => x !== null);
  }
  function uniqueIds(items: { id: string }[], label: string, file: string) {
    const seen = new Set<string>();
    for (const it of items) {
      if (seen.has(it.id)) problems.push({ file, message: `duplicate ${label} id "${it.id}"` });
      seen.add(it.id);
    }
  }

  const rel = (f: string) => f.replace(dir + '/', '');
  const release = parseWith(releaseInput, readYaml(join(dir, 'release.yaml')), 'release.yaml');
  const sources = parseList(sourceInput, join(dir, 'sources.yaml'));
  const periods = parseList(periodInput, join(dir, 'periods.yaml'));
  const locations = parseList(locationInput, join(dir, 'locations.yaml'));
  const visitsIn = parseList(visitInput, join(dir, 'visits.yaml'));
  const eventsIn = parseList(eventInput, join(dir, 'events.yaml'));
  const segmentsIn = parseList(segmentInput, join(dir, 'segments.yaml'));
  const guidesIn = existsSync(join(dir, 'study/guides.yaml')) ? parseList(guideInput, join(dir, 'study/guides.yaml')) : [];
  const worksIn = listYaml(join(dir, 'works')).map((f) => ({ file: f, data: parseWith(workInput, readYaml(f), rel(f)) }));
  const quizzesIn = listYaml(join(dir, 'quizzes')).map((f) => ({ file: f, data: parseWith(quizInput, readYaml(f), rel(f)) }));
  const dilemmasIn = listYaml(join(dir, 'dilemmas')).map((f) => ({ file: f, data: parseWith(dilemmaInput, readYaml(f), rel(f)) }));

  uniqueIds(sources, 'source', 'sources.yaml');
  uniqueIds(periods, 'period', 'periods.yaml');
  uniqueIds(locations, 'location', 'locations.yaml');
  uniqueIds(visitsIn, 'visit', 'visits.yaml');
  uniqueIds(eventsIn, 'event', 'events.yaml');
  uniqueIds(segmentsIn, 'segment', 'segments.yaml');

  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const locationById = new Map(locations.map((l) => [l.id, l]));
  const periodIds = new Set(periods.map((p) => p.id));
  const visitById = new Map(visitsIn.map((v) => [v.id, v]));
  const eventById = new Map(eventsIn.map((e) => [e.id, e]));

  const checkCitations = (cs: CitationInput[], file: string) => {
    for (const c of cs) if (!sourceById.has(c.source)) problems.push({ file, message: `unknown source "${c.source}"` });
  };

  // ---- Works (needed before events for relation checks)
  const works = worksIn
    .filter((w): w is { file: string; data: NonNullable<typeof w.data> } => w.data !== null)
    .map(({ file, data }) => {
      const f = rel(file);
      let sections = data.sections ?? [];
      if (data.sectionsFile) {
        const sf = join(dirname(file), data.sectionsFile);
        if (!existsSync(sf)) problems.push({ file: f, message: `sectionsFile not found: ${data.sectionsFile}` });
        else {
          const raw = readYaml(sf);
          sections = Array.isArray(raw) ? raw.map((s, i) => parseWith(sectionInput, s, `${rel(sf)}[${i}]`)).filter((s) => s !== null) : [];
        }
      }
      const numbers = new Set<number>();
      for (const s of sections) {
        if (numbers.has(s.number)) problems.push({ file: f, message: `duplicate section number ${s.number}` });
        numbers.add(s.number);
      }
      const editions = data.editions.map((e) => {
        if (!sourceById.has(e.source)) problems.push({ file: f, message: `edition ${e.id}: unknown source "${e.source}"` });
        let text: string[] | null = null;
        if (e.textFile) {
          const tf = join(dirname(file), e.textFile);
          if (!existsSync(tf)) problems.push({ file: f, message: `edition ${e.id}: textFile not found` });
          else {
            text = readFileSync(tf, 'utf8')
              .split(/\n\s*\n/)
              .map((s) => s.trim())
              .filter(Boolean);
            if (!/public domain/i.test(e.rights)) problems.push({ file: f, message: `edition ${e.id}: full text requires a public-domain rights statement` });
          }
        }
        return { ...e, text };
      });
      checkCitations(data.citations, f);
      return { ...data, sections: sections.map((s) => ({ ...s, label: s.label ?? `Chapter ${s.number}` })), editions };
    });
  const workIds = new Set(works.map((w) => w.id));
  uniqueIds(works, 'work', 'works/');

  // ---- Events
  const events = eventsIn
    .filter((e) => e.status !== 'candidate') // candidate records never enter a release
    .map((e, index) => {
      const f = `events.yaml#${e.id}`;
      if (e.location && !locationById.has(e.location)) problems.push({ file: f, message: `unknown location "${e.location}"` });
      if (e.location && e.visit === undefined)
        problems.push({ file: f, message: 'located events must name a visit (or visit: null for publication-only events)' });
      if (e.visit) {
        const v = visitById.get(e.visit);
        if (!v) problems.push({ file: f, message: `unknown visit "${e.visit}"` });
        else if (v.location !== e.location) problems.push({ file: f, message: `visit ${e.visit} is at ${v.location}, event is at ${e.location}` });
      }
      for (const p of e.periods) if (!periodIds.has(p)) problems.push({ file: f, message: `unknown period "${p}"` });
      for (const w of e.works) if (!workIds.has(w.id)) problems.push({ file: f, message: `unknown work "${w.id}"` });
      checkCitations(e.citations, f);
      for (const v of e.variants) if (!sourceById.has(v.source)) problems.push({ file: f, message: `variant: unknown source "${v.source}"` });
      if (e.citations.length === 0) problems.push({ file: f, message: 'published events need at least one citation' });
      if (e.status === 'disputed' && e.variants.length === 0) problems.push({ file: f, message: 'disputed events must record the alternative account' });
      if (release?.status === 'reviewed' && e.status === 'sourced')
        problems.push({ file: f, message: 'reviewed release cannot contain unreviewed (sourced) events' });
      const bounds = dateBounds(e.date);
      return { ...e, visit: e.visit ?? null, order: index + 1, dateLabel: formatHistoricalDate(e.date), ...bounds };
    });

  // Editorial order must not contradict determinate dates.
  for (let i = 1; i < events.length; i++) {
    const a = events[i - 1]!;
    const b = events[i]!;
    if (a.date.start && b.date.start && compareParts(b.date.start, a.date.start, 'determinate') < 0) {
      problems.push({ file: `events.yaml#${b.id}`, message: `ordered after ${a.id} but its date is determinately earlier` });
    }
  }

  // ---- Visits (derived event membership)
  const visits = visitsIn.map((v) => {
    if (!locationById.has(v.location)) problems.push({ file: `visits.yaml#${v.id}`, message: `unknown location "${v.location}"` });
    const eventIds = events.filter((e) => e.visit === v.id).map((e) => e.id);
    if (eventIds.length === 0) warnings.push({ file: `visits.yaml#${v.id}`, message: 'visit has no events' });
    return { ...v, dateLabel: formatHistoricalDate(v.date), eventIds };
  });

  // ---- Segments
  const publishedEventIds = new Set(events.map((e) => e.id));
  const segments = segmentsIn.flatMap((s) => {
    const f = `segments.yaml#${s.id}`;
    const from = eventById.get(s.from);
    const to = eventById.get(s.to);
    if (!from || !to || !publishedEventIds.has(s.from) || !publishedEventIds.has(s.to)) {
      problems.push({ file: f, message: 'segment endpoints must be published events' });
      return [];
    }
    if (s.from === s.to) problems.push({ file: f, message: 'segment endpoints must differ' });
    for (const src of s.sources) if (!sourceById.has(src)) problems.push({ file: f, message: `unknown source "${src}"` });
    const a = from.location ? locationById.get(from.location) : undefined;
    const b = to.location ? locationById.get(to.location) : undefined;
    if (!a || !b || a.lng === null || a.lat === null || b.lng === null || b.lat === null) {
      problems.push({ file: f, message: 'both endpoint events need located places with coordinates' });
      return [];
    }
    const coordinates =
      s.class === 'endpoints-only'
        ? buildRouteGeometry([[a.lng, a.lat], [b.lng, b.lat]])
        : buildRouteGeometry([[a.lng, a.lat], ...s.via, [b.lng, b.lat]]);
    return [{ ...s, coordinates }];
  });

  // ---- Guides
  const guides = guidesIn.map((g) => {
    if (g.work && !workIds.has(g.work)) problems.push({ file: `study/guides.yaml#${g.id}`, message: `unknown work "${g.work}"` });
    for (const s of g.sections) checkCitations(s.citations, `study/guides.yaml#${g.id}.${s.id}`);
    return g;
  });

  // ---- Quizzes
  const quizzes = quizzesIn
    .filter((q): q is { file: string; data: NonNullable<typeof q.data> } => q.data !== null)
    .map(({ file, data }) => {
      const f = rel(file);
      const qids = new Set<string>();
      for (const q of data.questions) {
        if (qids.has(q.id)) problems.push({ file: f, message: `duplicate question id ${q.id}` });
        qids.add(q.id);
        checkCitations(q.citations, `${f}#${q.id}`);
        if (q.kind === 'mcq') {
          const opts = q.options ?? [];
          if (opts.length < 2) problems.push({ file: f, message: `${q.id}: MCQ needs at least two options` });
          if (opts.filter((o) => o.correct).length !== 1) problems.push({ file: f, message: `${q.id}: MCQ needs exactly one correct option` });
          if (new Set(opts.map((o) => o.id)).size !== opts.length) problems.push({ file: f, message: `${q.id}: duplicate option ids` });
          if (q.accepted) problems.push({ file: f, message: `${q.id}: MCQ cannot have accepted answers` });
        } else {
          if (!q.accepted?.length) problems.push({ file: f, message: `${q.id}: identification needs accepted answers` });
          if (q.options) problems.push({ file: f, message: `${q.id}: identification cannot have options` });
          const norm = (q.accepted ?? []).map(normalizeAnswer);
          if (new Set(norm).size !== norm.length) problems.push({ file: f, message: `${q.id}: accepted answers duplicate after normalization` });
        }
      }
      return data;
    });
  uniqueIds(quizzes, 'quiz', 'quizzes/');

  // ---- Dilemmas
  const dilemmas = dilemmasIn
    .filter((d): d is { file: string; data: NonNullable<typeof d.data> } => d.data !== null)
    .map(({ file, data }) => {
      const f = rel(file);
      checkCitations(data.citations, f);
      const report = analyzeDilemmaGraph(
        data.start,
        data.nodes,
        data.choices.map((c) => ({ fromNodeId: c.from, toNodeId: c.to })),
      );
      if (!data.nodes.some((n) => n.id === data.start)) problems.push({ file: f, message: 'start node not found' });
      if (report.unreachable.length) problems.push({ file: f, message: `unreachable nodes: ${report.unreachable.join(', ')}` });
      if (report.deadEnds.length) problems.push({ file: f, message: `dead ends or terminal nodes with choices: ${report.deadEnds.join(', ')}` });
      if (report.cycles) problems.push({ file: f, message: 'graph contains a cycle' });
      if (report.danglingChoices) problems.push({ file: f, message: `${report.danglingChoices} choice(s) reference unknown nodes` });
      for (const n of data.nodes) {
        if (n.terminal && !n.narrative.some((p) => /hypothetical/i.test(p)))
          problems.push({ file: f, message: `terminal node ${n.id} must label its outcome as hypothetical` });
      }
      return data;
    });
  uniqueIds(dilemmas, 'dilemma', 'dilemmas/');

  if (!release) problems.push({ file: 'release.yaml', message: 'missing or invalid' });
  if (problems.length) throw new ContentError(problems);

  return {
    release: release!,
    sources,
    periods,
    locations,
    visits,
    events,
    segments,
    works,
    guides,
    quizzes,
    dilemmas,
    warnings,
  };
}

export type Release = ReturnType<typeof loadRelease>;
export type ReleaseEvent = Release['events'][number];
