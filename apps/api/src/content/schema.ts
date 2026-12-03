import { z } from 'zod';
import {
  coordinatePrecisionSchema,
  genreSchema,
  geometryClassSchema,
  guideSectionKindSchema,
  historicalDateSchema,
  idSchema,
  regionSchema,
  releaseStatusSchema,
  sourceTypeSchema,
  verificationStatusSchema,
  workRelationSchema,
} from '@rizal/contracts';

/** Authoring (YAML) schemas. Strict: unknown keys are errors, so typos never pass silently. */

const text = z.string().trim().min(1);
const lngLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

export const citationInput = z
  .object({
    source: idSchema,
    locator: text,
    claim: text,
    excerpt: text.optional(),
  })
  .strict();

export const variantInput = z
  .object({ claimKey: text, alternative: text, source: idSchema, locator: text, note: text })
  .strict();

export const releaseInput = z
  .object({ version: text, status: releaseStatusSchema, schemaVersion: z.literal(1), notes: text.optional() })
  .strict();

export const sourceInput = z
  .object({
    id: idSchema,
    type: sourceTypeSchema,
    title: text,
    author: z.string().nullable().default(null),
    publisher: z.string().nullable().default(null),
    year: z.string().nullable().default(null),
    url: z.string().url().nullable().default(null),
    accessed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
    rights: text,
    notes: z.string().nullable().default(null),
  })
  .strict();

export const periodInput = z
  .object({ id: idSchema, title: text, description: text, order: z.number().int(), startYear: z.number().int(), endYear: z.number().int() })
  .strict();

export const locationInput = z
  .object({
    id: idSchema,
    name: text,
    historicalName: z.string().nullable().default(null),
    modernName: text,
    region: regionSchema,
    lng: z.number().min(-180).max(180).nullable(),
    lat: z.number().min(-90).max(90).nullable(),
    coordinatePrecision: coordinatePrecisionSchema,
    coordinateNote: z.string().nullable().default(null),
    significance: text,
  })
  .strict()
  .refine((l) => (l.lng === null) === (l.lat === null), { message: 'lng and lat must both be present or both null' });

export const visitInput = z
  .object({ id: idSchema, location: idSchema, label: text, date: historicalDateSchema })
  .strict();

export const eventInput = z
  .object({
    id: idSchema,
    title: text,
    date: historicalDateSchema,
    location: idSchema.nullable(),
    visit: idSchema.nullable().optional(),
    periods: z.array(idSchema).min(1),
    summary: text,
    significance: text,
    narrative: z.array(text).min(1),
    works: z.array(z.object({ id: idSchema, relation: workRelationSchema }).strict()).default([]),
    status: verificationStatusSchema,
    citations: z.array(citationInput).default([]),
    variants: z.array(variantInput).default([]),
  })
  .strict();

export const segmentInput = z
  .object({
    id: idSchema,
    from: idSchema,
    to: idSchema,
    class: geometryClassSchema,
    method: z.string().nullable().default(null),
    note: text,
    via: z.array(lngLat).default([]),
    sources: z.array(idSchema).min(1),
  })
  .strict();

export const sectionInput = z
  .object({
    number: z.number().int().positive(),
    label: z.string().optional(),
    title: text,
    summary: z.string().nullable(),
    locator: z.string().optional(),
  })
  .strict();

export const editionInput = z
  .object({
    id: idSchema,
    language: z.enum(['es', 'en', 'tl']),
    title: text,
    translator: z.string().nullable(),
    year: text,
    rights: text,
    source: idSchema,
    url: z.string().url().nullable().default(null),
    textFile: z.string().optional(),
  })
  .strict();

export const workInput = z
  .object({
    id: idSchema,
    title: text,
    englishTitle: text,
    genre: genreSchema,
    date: historicalDateSchema,
    summary: text,
    themes: z.array(text).min(1),
    context: z.array(text).min(1),
    significance: text,
    characters: z.array(z.object({ name: text, role: text, allegory: text }).strict()).default([]),
    sections: z.array(sectionInput).optional(),
    sectionsFile: z.string().optional(),
    editions: z.array(editionInput).min(1),
    citations: z.array(citationInput).min(1),
  })
  .strict();

export const guideInput = z
  .object({
    id: idSchema,
    title: text,
    topic: text,
    work: idSchema.nullable(),
    summary: text,
    sections: z
      .array(
        z
          .object({
            id: idSchema,
            kind: guideSectionKindSchema,
            heading: text,
            body: z.array(text).min(1),
            author: z.string().optional(),
            citations: z.array(citationInput).default([]),
          })
          .strict()
          .refine((s) => s.kind !== 'reflection' || !!s.author, { message: 'team reflections need a named author' }),
      )
      .min(1),
  })
  .strict();

export const quizInput = z
  .object({
    id: idSchema,
    title: text,
    topic: text,
    description: text,
    questions: z
      .array(
        z
          .object({
            id: idSchema,
            kind: z.enum(['mcq', 'identification']),
            prompt: text,
            points: z.number().int().positive(),
            options: z
              .array(z.object({ id: idSchema, label: text, correct: z.boolean().optional() }).strict())
              .optional(),
            accepted: z.array(text).optional(),
            explanation: text,
            citations: z.array(citationInput).min(1),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

export const dilemmaInput = z
  .object({
    id: idSchema,
    title: text,
    setting: text,
    summary: text,
    version: z.number().int().positive(),
    disclaimer: text,
    context: z.array(text).min(1),
    start: idSchema,
    nodes: z
      .array(
        z
          .object({ id: idSchema, title: text, narrative: z.array(text).min(1), reflection: z.string().nullable(), terminal: z.boolean() })
          .strict(),
      )
      .min(2),
    choices: z
      .array(z.object({ id: idSchema, from: idSchema, to: idSchema, label: text, consequence: text }).strict())
      .min(1),
    actualHistory: z.array(text).min(1),
    citations: z.array(citationInput).min(1),
  })
  .strict();

export type CitationInput = z.infer<typeof citationInput>;
export type EventInput = z.infer<typeof eventInput>;
export type WorkInput = z.infer<typeof workInput>;
export type QuizInput = z.infer<typeof quizInput>;
export type DilemmaInput = z.infer<typeof dilemmaInput>;
export type GuideInput = z.infer<typeof guideInput>;
export type SegmentInput = z.infer<typeof segmentInput>;
