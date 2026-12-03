/** Validates every snapshot file against the shared response schemas and the manifest version. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { z } from 'zod';
import {
  dilemmaDetailSchema,
  dilemmaSummarySchema,
  envelope,
  eventDetailSchema,
  journeySchema,
  publicQuizSchema,
  quizSummarySchema,
  referenceSchema,
  studyGuideSchema,
  workDetailSchema,
  workSummarySchema,
} from '@rizal/contracts';
import { loadRelease } from '../src/content/load.js';

const DIR = resolve(import.meta.dirname, '../../web/public/content/v1');
if (!existsSync(join(DIR, 'manifest.json'))) {
  console.error('No snapshot found. Run npm run snapshot:build.');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8'));
const release = loadRelease();
const problems: string[] = [];
if (manifest.contentVersion !== release.release.version) {
  problems.push(`manifest version ${manifest.contentVersion} does not match content/release.yaml ${release.release.version}`);
}

const rules: [RegExp, z.ZodTypeAny][] = [
  [/^journey\.json$/, journeySchema],
  [/^events\/[^/]+\.json$/, eventDetailSchema],
  [/^works\.json$/, z.array(workSummarySchema)],
  [/^works\/[^/]+\.json$/, workDetailSchema],
  [/^study-guides\.json$/, z.array(studyGuideSchema)],
  [/^quizzes\.json$/, z.array(quizSummarySchema)],
  [/^quizzes\/[^/]+\.json$/, publicQuizSchema],
  [/^dilemmas\.json$/, z.array(dilemmaSummarySchema)],
  [/^dilemmas\/[^/]+\.json$/, dilemmaDetailSchema],
  [/^references\.json$/, z.array(referenceSchema)],
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

let count = 0;
for (const file of walk(DIR)) {
  const rel = relative(DIR, file);
  if (rel === 'manifest.json') continue;
  const raw = readFileSync(file, 'utf8');
  const rule = rules.find(([re]) => re.test(rel));
  if (!rule) {
    problems.push(`${rel}: unexpected file`);
    continue;
  }
  if (/"correct"\s*:|"accepted"\s*:|normalized_answer/.test(raw)) problems.push(`${rel}: contains answer-key fields`);
  const r = envelope(rule[1]).safeParse(JSON.parse(raw));
  if (!r.success) problems.push(`${rel}: ${r.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  else {
    if (r.data.meta.contentVersion !== manifest.contentVersion) problems.push(`${rel}: version mismatch`);
    if (r.data.meta.source !== 'snapshot') problems.push(`${rel}: meta.source must be "snapshot"`);
  }
  count++;
}
if (count !== manifest.files) problems.push(`manifest lists ${manifest.files} files, found ${count}`);

if (problems.length) {
  console.error(`Snapshot invalid:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`Snapshot ${manifest.contentVersion} valid: ${count} files.`);
