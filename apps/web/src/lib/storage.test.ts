import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createStore } from './storage';

const schema = z.object({ answers: z.record(z.string(), z.string()) });

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('versioned storage', () => {
  it('round-trips valid data under a namespaced key', () => {
    const s = createStore('rizal:test:v1', 1, schema);
    expect(s.write({ answers: { q1: 'a' } })).toBe(true);
    expect(s.read()).toEqual({ answers: { q1: 'a' } });
    expect(Object.keys(window.localStorage)).toEqual(['rizal:test:v1']);
  });

  it('ignores corrupt JSON and schema-version mismatches', () => {
    const s = createStore('rizal:test:v1', 2, schema);
    window.localStorage.setItem('rizal:test:v1', '{not json');
    expect(s.read()).toBeNull();
    window.localStorage.setItem('rizal:test:v1', JSON.stringify({ schemaVersion: 1, updatedAt: 'x', value: { answers: {} } }));
    expect(s.read()).toBeNull();
    window.localStorage.setItem('rizal:test:v1', JSON.stringify({ schemaVersion: 2, updatedAt: 'x', value: { answers: { q: 5 } } }));
    expect(s.read()).toBeNull();
  });

  it('degrades safely when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const s = createStore('rizal:test:v1', 1, schema);
    expect(s.available).toBe(false);
    expect(s.write({ answers: {} })).toBe(false);
    expect(s.read()).toBeNull();
    expect(() => s.clear()).not.toThrow();
  });

  it('refuses oversized payloads instead of exceeding quota', () => {
    const s = createStore('rizal:test:v1', 1, schema);
    expect(s.write({ answers: { big: 'x'.repeat(70_000) } })).toBe(false);
  });

  it('clear removes only its own key', () => {
    window.localStorage.setItem('other-site-data', 'keep');
    const s = createStore('rizal:test:v1', 1, schema);
    s.write({ answers: {} });
    s.clear();
    expect(window.localStorage.getItem('other-site-data')).toBe('keep');
  });
});
