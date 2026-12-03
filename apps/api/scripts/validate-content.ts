import { ContentError, loadRelease } from '../src/content/load.js';

try {
  const r = loadRelease();
  console.log(
    `Content ${r.release.version} (${r.release.status}) valid: ${r.events.length} events, ${r.locations.length} locations, ` +
      `${r.visits.length} visits, ${r.segments.length} segments, ${r.works.length} works, ${r.guides.length} guides, ` +
      `${r.quizzes.length} quizzes, ${r.dilemmas.length} dilemmas, ${r.sources.length} sources.`,
  );
  for (const w of r.warnings) console.warn(`warning ${w.file}: ${w.message}`);
} catch (e) {
  if (e instanceof ContentError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}
