import { describe, expect, it } from 'vitest';
import {
  analyzeDilemmaGraph,
  dateBounds,
  evaluateRequestSchema,
  formatHistoricalDate,
  historicalDateSchema,
  normalizeAnswer,
} from './index.js';

describe('historical dates', () => {
  it('formats year-only dates without inventing a day', () => {
    expect(formatHistoricalDate({ start: { year: 1887 }, precision: 'year' })).toBe('1887');
  });

  it('formats day, month, approximate and range precision', () => {
    expect(formatHistoricalDate({ start: { year: 1861, month: 6, day: 19 }, precision: 'day' })).toBe('19 June 1861');
    expect(formatHistoricalDate({ start: { year: 1882, month: 5 }, precision: 'month' })).toBe('May 1882');
    expect(formatHistoricalDate({ start: { year: 1885 }, precision: 'approximate' })).toBe('c. 1885');
    expect(
      formatHistoricalDate({ start: { year: 1892 }, end: { year: 1896 }, precision: 'range' }),
    ).toBe('1892–1896');
    expect(
      formatHistoricalDate({ start: { year: 1888, month: 5 }, end: { year: 1888, month: 6 }, precision: 'range' }),
    ).toBe('May–June 1888');
    expect(
      formatHistoricalDate({ start: { year: 1896, month: 12, day: 29 }, end: { year: 1896, month: 12, day: 30 }, precision: 'range' }),
    ).toBe('29–30 December 1896');
  });

  it('labels unknown dates as unknown', () => {
    expect(formatHistoricalDate({ precision: 'unknown' })).toBe('Date unknown');
  });

  it('derives bounds as intervals, not exact days', () => {
    expect(dateBounds({ start: { year: 1887 }, precision: 'year' })).toEqual({
      earliest: '1887-01-01',
      latest: '1887-12-31',
    });
    expect(dateBounds({ start: { year: 1888, month: 2 }, precision: 'month' }).latest).toBe('1888-02-29');
  });

  it('rejects invalid calendar dates and day without month', () => {
    expect(historicalDateSchema.safeParse({ start: { year: 1891, month: 2, day: 29 }, precision: 'day' }).success).toBe(false);
    expect(historicalDateSchema.safeParse({ start: { year: 1891, day: 3 }, precision: 'day' }).success).toBe(false);
  });

  it('rejects end before start only when determinate', () => {
    expect(
      historicalDateSchema.safeParse({ start: { year: 1890 }, end: { year: 1889 }, precision: 'range' }).success,
    ).toBe(false);
    expect(
      historicalDateSchema.safeParse({ start: { year: 1890, month: 5 }, end: { year: 1890 }, precision: 'range' }).success,
    ).toBe(true);
  });
});

describe('answer normalization', () => {
  it('trims, collapses whitespace and case-folds but keeps diacritics', () => {
    expect(normalizeAnswer('  Noli   Me  Tángere ')).toBe('noli me tángere');
    expect(normalizeAnswer('Noli Me Tangere')).not.toBe(normalizeAnswer('Noli Me Tángere'));
  });
});

describe('evaluate request', () => {
  it('requires exactly one answer form and rejects extra fields', () => {
    expect(
      evaluateRequestSchema.safeParse({ contentVersion: 'v', mode: 'full', answers: [{ questionId: 'q', optionId: 'a', text: 'x' }] })
        .success,
    ).toBe(false);
    expect(
      evaluateRequestSchema.safeParse({ contentVersion: 'v', mode: 'full', answers: [], score: 10 }).success,
    ).toBe(false);
  });
});

describe('dilemma graph', () => {
  it('reports unreachable nodes, dead ends and cycles', () => {
    const r = analyzeDilemmaGraph(
      'a',
      [
        { id: 'a', terminal: false },
        { id: 'b', terminal: false },
        { id: 'c', terminal: true },
        { id: 'd', terminal: true },
      ],
      [
        { fromNodeId: 'a', toNodeId: 'b' },
        { fromNodeId: 'b', toNodeId: 'a' },
      ],
    );
    expect(r.unreachable).toEqual(['c', 'd']);
    expect(r.cycles).toBe(true);
  });
});
