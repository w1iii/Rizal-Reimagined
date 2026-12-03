import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import { z, type ZodType } from 'zod';
import {
  SCHEMA_VERSION,
  eventsQuerySchema,
  evaluateRequestSchema,
  guidesQuerySchema,
  idSchema,
  listQuerySchema,
  locationsQuerySchema,
  referencesQuerySchema,
  segmentsQuerySchema,
  worksQuerySchema,
  type Meta,
} from '@rizal/contracts';
import type { Config } from './config.js';
import type { Db } from './db/pool.js';
import { HttpError } from './http/errors.js';
import * as content from './services/content.js';

export interface AppDeps {
  db: Db;
  config: Pick<Config, 'ALLOWED_ORIGINS' | 'TRUST_PROXY_HOPS' | 'RATE_LIMIT_READ_PER_MIN' | 'RATE_LIMIT_EVALUATE_PER_MIN' | 'NODE_ENV'>;
  logger?: Logger;
}

function parse<T>(schema: ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) {
    throw new HttpError(
      400,
      'INVALID_REQUEST',
      'The request is invalid.',
      r.error.issues.map((i) => ({ path: i.path.join('.') || '(root)', message: i.message })),
    );
  }
  return r.data;
}

const idParam = z.object({ id: idSchema });

export function createApp({ db, config, logger }: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.set('etag', 'strong');

  // Release metadata is read once per 30 s; seeds change it only on deploy.
  let metaCache: { at: number; value: content.ReleaseMeta } | null = null;
  async function meta(): Promise<content.ReleaseMeta> {
    if (metaCache && Date.now() - metaCache.at < 30_000) return metaCache.value;
    const value = await content.getReleaseMeta(db);
    metaCache = { at: Date.now(), value };
    return value;
  }
  async function envelope(extra: Partial<Meta> = {}): Promise<Meta> {
    const m = await meta();
    return { schemaVersion: SCHEMA_VERSION, contentVersion: m.contentVersion, releaseStatus: m.releaseStatus, source: 'api', ...extra };
  }

  app.use((req, res, next) => {
    const id = randomUUID();
    res.locals.requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
  });
  if (logger) {
    app.use(
      pinoHttp({
        logger,
        genReqId: (_req, res) => res.getHeader('X-Request-Id') as string,
        // Never log bodies (quiz answers) or full IPs.
        serializers: {
          req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url }),
          res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
        },
      }),
    );
  }
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: config.ALLOWED_ORIGINS,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type'],
      credentials: false,
      maxAge: 600,
    }),
  );

  // Liveness: no database access, no secrets.
  app.get('/health', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ status: 'ok' });
  });
  // Readiness: bounded database check.
  app.get('/ready', async (_req, res) => {
    try {
      const m = await content.getReleaseMeta(db);
      res.set('Cache-Control', 'no-store').json({ status: 'ok', contentVersion: m.contentVersion });
    } catch {
      res.status(503).set('Cache-Control', 'no-store').json({ error: { code: 'NOT_READY', message: 'Database unavailable.' } });
    }
  });

  const readLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.RATE_LIMIT_READ_PER_MIN,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, new HttpError(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment.')),
  });
  const evaluateLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.RATE_LIMIT_EVALUATE_PER_MIN,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, new HttpError(429, 'RATE_LIMITED', 'Too many answer checks. Please wait a moment.')),
  });

  const api = express.Router();
  api.use(readLimiter);
  const cacheable: RequestHandler = (_req, res, next) => {
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    next();
  };

  api.get('/journey', cacheable, async (_req, res) => {
    res.json({ data: await content.getJourney(db), meta: await envelope() });
  });
  api.get('/periods', cacheable, async (req, res) => {
    parse(z.object({}).strict(), req.query);
    res.json({ data: await content.listPeriods(db), meta: await envelope() });
  });
  api.get('/locations', cacheable, async (req, res) => {
    const q = parse(locationsQuerySchema, req.query);
    const r = await content.listLocations(db, q);
    res.json({ data: r.items, meta: await envelope({ limit: q.limit, offset: q.offset, total: r.total }) });
  });
  api.get('/locations/:id', cacheable, async (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json({ data: await content.getLocation(db, id), meta: await envelope() });
  });
  api.get('/events', cacheable, async (req, res) => {
    const q = parse(eventsQuerySchema, req.query);
    const r = await content.listEvents(db, q);
    res.json({ data: r.items, meta: await envelope({ limit: q.limit, offset: q.offset, total: r.total }) });
  });
  api.get('/events/:id', cacheable, async (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json({ data: await content.getEvent(db, id), meta: await envelope() });
  });
  api.get('/journey-segments', cacheable, async (req, res) => {
    const q = parse(segmentsQuerySchema, req.query);
    const r = await content.listSegments(db, q);
    res.json({ data: r.items, meta: await envelope({ limit: q.limit, offset: q.offset, total: r.total }) });
  });
  api.get('/works', cacheable, async (req, res) => {
    const q = parse(worksQuerySchema, req.query);
    const r = await content.listWorks(db, q);
    res.json({ data: r.items, meta: await envelope({ limit: q.limit, offset: q.offset, total: r.total }) });
  });
  api.get('/works/:id', cacheable, async (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json({ data: await content.getWork(db, id), meta: await envelope() });
  });
  api.get('/study-guides', cacheable, async (req, res) => {
    const q = parse(guidesQuerySchema, req.query);
    const r = await content.listGuides(db, q);
    res.json({ data: r.items, meta: await envelope({ limit: q.limit, offset: q.offset, total: r.total }) });
  });
  api.get('/quizzes', cacheable, async (req, res) => {
    parse(listQuerySchema, req.query);
    const m = await meta();
    res.json({ data: await content.listQuizzes(db, m.contentVersion), meta: await envelope() });
  });
  api.get('/quizzes/:id', cacheable, async (req, res) => {
    const { id } = parse(idParam, req.params);
    const m = await meta();
    res.json({ data: await content.getQuiz(db, id, m.contentVersion), meta: await envelope() });
  });
  api.post('/quizzes/:id/evaluate', evaluateLimiter, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { id } = parse(idParam, req.params);
    const body = parse(evaluateRequestSchema, req.body);
    const m = await meta();
    res.json({ data: await content.evaluateQuiz(db, id, body, m.contentVersion), meta: await envelope() });
  });
  api.get('/dilemmas', cacheable, async (_req, res) => {
    res.json({ data: await content.listDilemmas(db), meta: await envelope() });
  });
  api.get('/dilemmas/:id', cacheable, async (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json({ data: await content.getDilemma(db, id), meta: await envelope() });
  });
  api.get('/references', cacheable, async (req, res) => {
    const q = parse(referencesQuerySchema, req.query);
    const r = await content.listReferences(db, q);
    res.json({ data: r.items, meta: await envelope({ limit: q.limit, offset: q.offset, total: r.total }) });
  });

  app.use('/api/v1', express.json({ limit: '16kb', strict: true }), api);

  app.use((_req, res) => sendError(res, new HttpError(404, 'NOT_FOUND', 'No such endpoint.')));

  // Error envelope: no stack traces or database internals.
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return sendError(res, err);
    const e = err as { type?: string; status?: number };
    if (e?.type === 'entity.too.large') return sendError(res, new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.'));
    if (e?.type === 'entity.parse.failed') return sendError(res, new HttpError(400, 'INVALID_JSON', 'Request body is not valid JSON.'));
    const pgCode = (err as { code?: string })?.code;
    if (pgCode && /^(08|57P0|53)/.test(pgCode)) {
      req.log?.warn({ pgCode }, 'database unavailable');
      return sendError(res, new HttpError(503, 'SERVICE_UNAVAILABLE', 'The archive service is temporarily unavailable.'));
    }
    req.log?.error({ err }, 'unhandled error');
    return sendError(res, new HttpError(500, 'INTERNAL_ERROR', 'Something went wrong.'));
  });

  return app;
}

function sendError(res: Response, err: HttpError) {
  res
    .status(err.status)
    .set('Cache-Control', 'no-store')
    .json({ error: { code: err.code, message: err.message, requestId: res.locals.requestId, ...(err.details ? { details: err.details } : {}) } });
}
