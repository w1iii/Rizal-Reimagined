import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import {
  dilemmaDetailSchema,
  dilemmaSummarySchema,
  eventDetailSchema,
  journeySchema,
  publicQuizSchema,
  quizSummarySchema,
  referenceSchema,
  studyGuideSchema,
  workDetailSchema,
  workSummarySchema,
} from '@rizal/contracts';
import { API_BASE, ApiError, fetchSnapshot, fetchWithFallback } from './api';

const retry = (count: number, e: unknown) => (e instanceof ApiError ? e.retryable && count < 2 : count < 2);

/** Journey: snapshot first so the map never waits for a cold API. */
export function useJourney() {
  return useQuery({
    queryKey: ['journey'],
    queryFn: ({ signal }) => fetchSnapshot('journey.json', journeySchema, signal),
    staleTime: Infinity,
    retry,
  });
}

/** Background live check: compares the API's content version with the loaded snapshot. */
export function useLiveVersion(enabled: boolean) {
  return useQuery({
    queryKey: ['live-version'],
    queryFn: async ({ signal }) => {
      const res = await fetch(`${API_BASE}/ready`, { signal: AbortSignal.any([signal, AbortSignal.timeout(75_000)]) });
      if (!res.ok) throw new ApiError(res.status, 'NOT_READY', 'Archive service not ready.');
      const body = z.object({ contentVersion: z.string() }).parse(await res.json());
      return body.contentVersion;
    },
    enabled,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useEventDetail(id: string | null) {
  return useQuery({
    queryKey: ['event', id],
    queryFn: ({ signal }) => fetchWithFallback(`/events/${id}`, `events/${id}.json`, eventDetailSchema, signal),
    enabled: !!id,
    staleTime: 5 * 60_000,
    retry,
  });
}

export function useWorks() {
  return useQuery({
    queryKey: ['works'],
    queryFn: ({ signal }) => fetchWithFallback('/works?limit=100', 'works.json', z.array(workSummarySchema), signal),
    staleTime: 5 * 60_000,
    retry,
  });
}

export function useWork(id: string) {
  return useQuery({
    queryKey: ['work', id],
    queryFn: ({ signal }) => fetchWithFallback(`/works/${id}`, `works/${id}.json`, workDetailSchema, signal),
    staleTime: 5 * 60_000,
    retry,
  });
}

export function useGuides() {
  return useQuery({
    queryKey: ['guides'],
    queryFn: ({ signal }) => fetchWithFallback('/study-guides?limit=100', 'study-guides.json', z.array(studyGuideSchema), signal),
    staleTime: 5 * 60_000,
    retry,
  });
}

export function useQuizzes() {
  return useQuery({
    queryKey: ['quizzes'],
    queryFn: ({ signal }) => fetchWithFallback('/quizzes', 'quizzes.json', z.array(quizSummarySchema), signal),
    staleTime: 5 * 60_000,
    retry,
  });
}

export function useQuiz(id: string | null) {
  return useQuery({
    queryKey: ['quiz', id],
    queryFn: ({ signal }) => fetchWithFallback(`/quizzes/${id}`, `quizzes/${id}.json`, publicQuizSchema, signal),
    enabled: !!id,
    staleTime: 5 * 60_000,
    retry,
  });
}

export function useDilemmas() {
  return useQuery({
    queryKey: ['dilemmas'],
    queryFn: ({ signal }) => fetchWithFallback('/dilemmas', 'dilemmas.json', z.array(dilemmaSummarySchema), signal),
    staleTime: 5 * 60_000,
    retry,
  });
}

export function useDilemma(id: string | null) {
  return useQuery({
    queryKey: ['dilemma', id],
    queryFn: ({ signal }) => fetchWithFallback(`/dilemmas/${id}`, `dilemmas/${id}.json`, dilemmaDetailSchema, signal),
    enabled: !!id,
    staleTime: 5 * 60_000,
    retry,
  });
}

/** References: the full bibliography is small; search and filters run on the API when live. */
export function useReferences(params: { q: string; type: string }) {
  const search = new URLSearchParams({ limit: '100' });
  if (params.q) search.set('q', params.q);
  if (params.type) search.set('type', params.type);
  return useQuery({
    queryKey: ['references', params],
    queryFn: async ({ signal }) => {
      const res = await fetchWithFallback(`/references?${search}`, 'references.json', z.array(referenceSchema), signal);
      if (res.meta.source === 'snapshot') {
        // Same filter semantics applied locally to the snapshot copy.
        const q = params.q.toLocaleLowerCase();
        res.data = res.data.filter(
          (r) =>
            (!params.type || r.type === params.type) &&
            (!q || [r.title, r.author, r.publisher, r.notes].some((f) => f?.toLocaleLowerCase().includes(q))),
        );
      }
      return res;
    },
    placeholderData: (prev) => prev,
    staleTime: 5 * 60_000,
    retry,
  });
}
