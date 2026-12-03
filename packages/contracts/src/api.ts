import { z } from 'zod';
import { historicalDateSchema } from './dates.js';

export const SCHEMA_VERSION = 1;

export const idSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase slug');

export const regionSchema = z.enum(['philippines', 'asia', 'europe', 'americas', 'africa']);
export type Region = z.infer<typeof regionSchema>;

export const verificationStatusSchema = z.enum(['candidate', 'sourced', 'reviewed', 'disputed']);
export const releaseStatusSchema = z.enum(['draft', 'reviewed']);

export const metaSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  contentVersion: z.string(),
  releaseStatus: releaseStatusSchema,
  source: z.enum(['api', 'snapshot']),
  limit: z.number().int().optional(),
  offset: z.number().int().optional(),
  total: z.number().int().optional(),
});
export type Meta = z.infer<typeof metaSchema>;

export function envelope<T extends z.ZodTypeAny>(data: T) {
  return z.object({ data, meta: metaSchema });
}

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/* ---------- Sources and citations ---------- */

export const sourceTypeSchema = z.enum(['primary', 'secondary', 'institutional', 'dataset', 'software', 'font']);

export const sourceSchema = z.object({
  id: idSchema,
  type: sourceTypeSchema,
  title: z.string(),
  author: z.string().nullable(),
  publisher: z.string().nullable(),
  year: z.string().nullable(),
  url: z.string().url().nullable(),
  accessed: z.string().nullable(),
  rights: z.string(),
  notes: z.string().nullable(),
});
export type Source = z.infer<typeof sourceSchema>;

export const citationSchema = z.object({
  sourceId: idSchema,
  sourceTitle: z.string(),
  locator: z.string(),
  claim: z.string(),
  excerpt: z.string().nullable(),
  url: z.string().nullable(),
});
export type Citation = z.infer<typeof citationSchema>;

export const claimVariantSchema = z.object({
  claimKey: z.string(),
  alternative: z.string(),
  sourceId: idSchema,
  sourceTitle: z.string(),
  locator: z.string(),
  note: z.string(),
});
export type ClaimVariant = z.infer<typeof claimVariantSchema>;

/* ---------- Journey ---------- */

export const periodSchema = z.object({
  id: idSchema,
  title: z.string(),
  description: z.string(),
  order: z.number().int(),
  startYear: z.number().int(),
  endYear: z.number().int(),
});
export type Period = z.infer<typeof periodSchema>;

export const coordinatePrecisionSchema = z.enum(['site', 'city', 'approximate']);

export const locationSchema = z.object({
  id: idSchema,
  name: z.string(),
  historicalName: z.string().nullable(),
  modernName: z.string(),
  region: regionSchema,
  lng: z.number().min(-180).max(180).nullable(),
  lat: z.number().min(-90).max(90).nullable(),
  coordinatePrecision: coordinatePrecisionSchema,
  coordinateNote: z.string().nullable(),
  significance: z.string(),
});
export type Location = z.infer<typeof locationSchema>;

export const eventSummarySchema = z.object({
  id: idSchema,
  order: z.number().int(),
  title: z.string(),
  date: historicalDateSchema,
  dateLabel: z.string(),
  earliest: z.string().nullable(),
  latest: z.string().nullable(),
  locationId: idSchema.nullable(),
  visitId: idSchema.nullable(),
  periodIds: z.array(idSchema),
  summary: z.string(),
  workIds: z.array(idSchema),
  verificationStatus: verificationStatusSchema,
});
export type EventSummary = z.infer<typeof eventSummarySchema>;

export const visitSchema = z.object({
  id: idSchema,
  locationId: idSchema,
  label: z.string(),
  date: historicalDateSchema,
  dateLabel: z.string(),
  eventIds: z.array(idSchema),
});
export type Visit = z.infer<typeof visitSchema>;

export const geometryClassSchema = z.enum(['documented-path', 'illustrative', 'endpoints-only']);
export type GeometryClass = z.infer<typeof geometryClassSchema>;

export const segmentSchema = z.object({
  id: idSchema,
  fromEventId: idSchema,
  toEventId: idSchema,
  geometryClass: geometryClassSchema,
  /** [lng, lat] pairs; longitudes may be unwrapped beyond ±180 to cross the antimeridian. */
  coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
  method: z.string().nullable(),
  note: z.string(),
  sourceIds: z.array(idSchema),
});
export type Segment = z.infer<typeof segmentSchema>;

export const journeySchema = z.object({
  periods: z.array(periodSchema),
  locations: z.array(locationSchema),
  visits: z.array(visitSchema),
  events: z.array(eventSummarySchema),
  segments: z.array(segmentSchema),
});
export type Journey = z.infer<typeof journeySchema>;

export const workRelationSchema = z.enum(['written', 'published', 'discussed', 'context']);

export const eventDetailSchema = eventSummarySchema.extend({
  significance: z.string(),
  narrative: z.array(z.string()),
  location: locationSchema.nullable(),
  works: z.array(z.object({ id: idSchema, title: z.string(), relation: workRelationSchema })),
  citations: z.array(citationSchema),
  variants: z.array(claimVariantSchema),
});
export type EventDetail = z.infer<typeof eventDetailSchema>;

/* ---------- Works ---------- */

export const genreSchema = z.enum(['novel', 'poem', 'essay']);

export const workSummarySchema = z.object({
  id: idSchema,
  title: z.string(),
  englishTitle: z.string(),
  genre: genreSchema,
  date: historicalDateSchema,
  dateLabel: z.string(),
  summary: z.string(),
  themes: z.array(z.string()),
});
export type WorkSummary = z.infer<typeof workSummarySchema>;

export const editionSchema = z.object({
  id: idSchema,
  language: z.enum(['es', 'en', 'tl']),
  title: z.string(),
  translator: z.string().nullable(),
  year: z.string(),
  rights: z.string(),
  sourceId: idSchema,
  sourceTitle: z.string(),
  url: z.string().nullable(),
  /** Full text only when lawful (public domain) and requested for display; stanzas/paragraphs. */
  text: z.array(z.string()).nullable(),
});
export type Edition = z.infer<typeof editionSchema>;

export const workSectionSchema = z.object({
  id: idSchema,
  number: z.number().int(),
  label: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  /** Where in the cited edition the summary was read, e.g. "Ch. IV, l. 2740". */
  locator: z.string().nullable(),
});
export type WorkSection = z.infer<typeof workSectionSchema>;

export const characterSchema = z.object({
  name: z.string(),
  role: z.string(),
  allegory: z.string(),
});

export const workDetailSchema = workSummarySchema.extend({
  context: z.array(z.string()),
  significance: z.string(),
  characters: z.array(characterSchema),
  sections: z.array(workSectionSchema),
  editions: z.array(editionSchema),
  citations: z.array(citationSchema),
  relatedEvents: z.array(z.object({ id: idSchema, title: z.string(), dateLabel: z.string() })),
});
export type WorkDetail = z.infer<typeof workDetailSchema>;

/* ---------- Study ---------- */

export const guideSectionKindSchema = z.enum(['guide', 'discussion', 'relevance', 'reflection']);

export const guideSectionSchema = z.object({
  id: idSchema,
  kind: guideSectionKindSchema,
  heading: z.string(),
  body: z.array(z.string()),
  author: z.string().nullable(),
  citations: z.array(citationSchema),
});

export const studyGuideSchema = z.object({
  id: idSchema,
  title: z.string(),
  topic: z.string(),
  workId: idSchema.nullable(),
  summary: z.string(),
  sections: z.array(guideSectionSchema),
});
export type StudyGuide = z.infer<typeof studyGuideSchema>;

export const quizSummarySchema = z.object({
  id: idSchema,
  title: z.string(),
  topic: z.string(),
  description: z.string(),
  questionCount: z.number().int(),
  contentVersion: z.string(),
});
export type QuizSummary = z.infer<typeof quizSummarySchema>;

export const publicQuestionSchema = z.object({
  id: idSchema,
  kind: z.enum(['mcq', 'identification']),
  prompt: z.string(),
  points: z.number().int().positive(),
  options: z.array(z.object({ id: idSchema, label: z.string() })).nullable(),
});
export type PublicQuestion = z.infer<typeof publicQuestionSchema>;

export const publicQuizSchema = quizSummarySchema.extend({
  questions: z.array(publicQuestionSchema),
});
export type PublicQuiz = z.infer<typeof publicQuizSchema>;

export const MAX_IDENTIFICATION_LENGTH = 120;

export const evaluateRequestSchema = z
  .object({
    contentVersion: z.string().min(1).max(80),
    mode: z.enum(['full', 'single']),
    answers: z
      .array(
        z
          .object({
            questionId: idSchema,
            optionId: idSchema.optional(),
            text: z.string().max(MAX_IDENTIFICATION_LENGTH).optional(),
          })
          .strict()
          .refine((a) => (a.optionId === undefined) !== (a.text === undefined), {
            message: 'exactly one of optionId or text',
          }),
      )
      .max(200),
  })
  .strict();
export type EvaluateRequest = z.infer<typeof evaluateRequestSchema>;

export const evaluatedItemSchema = z.object({
  questionId: idSchema,
  answered: z.boolean(),
  correct: z.boolean(),
  pointsAwarded: z.number().int(),
  points: z.number().int(),
  acceptedAnswer: z.string(),
  explanation: z.string(),
  citations: z.array(citationSchema),
});

export const evaluateResponseSchema = z.object({
  quizId: idSchema,
  contentVersion: z.string(),
  mode: z.enum(['full', 'single']),
  items: z.array(evaluatedItemSchema),
  score: z.number().int(),
  possible: z.number().int(),
  answered: z.number().int(),
  total: z.number().int(),
});
export type EvaluateResponse = z.infer<typeof evaluateResponseSchema>;

/* ---------- Dilemmas ---------- */

export const dilemmaSummarySchema = z.object({
  id: idSchema,
  title: z.string(),
  setting: z.string(),
  summary: z.string(),
});
export type DilemmaSummary = z.infer<typeof dilemmaSummarySchema>;

export const dilemmaNodeSchema = z.object({
  id: idSchema,
  title: z.string(),
  narrative: z.array(z.string()),
  reflection: z.string().nullable(),
  terminal: z.boolean(),
});

export const dilemmaChoiceSchema = z.object({
  id: idSchema,
  fromNodeId: idSchema,
  toNodeId: idSchema,
  label: z.string(),
  consequence: z.string(),
});

export const dilemmaDetailSchema = dilemmaSummarySchema.extend({
  context: z.array(z.string()),
  startNodeId: idSchema,
  actualHistory: z.array(z.string()),
  disclaimer: z.string(),
  version: z.number().int(),
  nodes: z.array(dilemmaNodeSchema),
  choices: z.array(dilemmaChoiceSchema),
  citations: z.array(citationSchema),
});
export type DilemmaDetail = z.infer<typeof dilemmaDetailSchema>;

/* ---------- References ---------- */

export const referenceSchema = sourceSchema.extend({
  usedFor: z.array(z.string()),
});
export type Reference = z.infer<typeof referenceSchema>;

/* ---------- Query schemas ---------- */

export const listQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    offset: z.coerce.number().int().min(0).max(10_000).default(0),
  })
  .strict();

export const eventsQuerySchema = listQuerySchema.extend({
  period: idSchema.optional(),
  region: regionSchema.optional(),
  location: idSchema.optional(),
  from: z.coerce.number().int().min(1800).max(1950).optional(),
  to: z.coerce.number().int().min(1800).max(1950).optional(),
  q: z.string().trim().min(1).max(80).optional(),
});

export const worksQuerySchema = listQuerySchema.extend({
  genre: genreSchema.optional(),
  q: z.string().trim().min(1).max(80).optional(),
});

export const referencesQuerySchema = listQuerySchema.extend({
  type: sourceTypeSchema.optional(),
  q: z.string().trim().min(1).max(80).optional(),
});

export const locationsQuerySchema = listQuerySchema.extend({
  region: regionSchema.optional(),
});

export const segmentsQuerySchema = listQuerySchema.extend({
  geometryClass: geometryClassSchema.optional(),
});

export const guidesQuerySchema = listQuerySchema.extend({
  work: idSchema.optional(),
});

/** Health is intentionally tiny and unversioned. */
export const healthSchema = z.object({ status: z.literal('ok') });
