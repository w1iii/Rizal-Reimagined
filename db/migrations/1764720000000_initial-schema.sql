-- Up Migration
-- Normalized public educational content. No visitor, account, session or quiz-attempt tables.

CREATE TABLE content_release (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  version text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft', 'reviewed')),
  schema_version integer NOT NULL,
  notes text,
  seeded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE historical_sources (
  id text PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('primary', 'secondary', 'institutional', 'dataset', 'software', 'font')),
  title text NOT NULL,
  author text,
  publisher text,
  year text,
  url text,
  accessed date,
  rights text NOT NULL,
  notes text,
  search tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(author, '') || ' ' || coalesce(publisher, '') || ' ' || coalesce(notes, ''))
  ) STORED
);
CREATE INDEX historical_sources_type_title_idx ON historical_sources (type, title);

CREATE TABLE historical_periods (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  display_order integer NOT NULL UNIQUE,
  start_year integer NOT NULL,
  end_year integer NOT NULL CHECK (end_year >= start_year)
);

CREATE TABLE locations (
  id text PRIMARY KEY,
  name text NOT NULL,
  historical_name text,
  modern_name text NOT NULL,
  region text NOT NULL CHECK (region IN ('philippines', 'asia', 'europe', 'americas', 'africa')),
  longitude double precision CHECK (longitude BETWEEN -180 AND 180),
  latitude double precision CHECK (latitude BETWEEN -90 AND 90),
  coordinate_precision text NOT NULL CHECK (coordinate_precision IN ('site', 'city', 'approximate')),
  coordinate_note text,
  significance text NOT NULL,
  CHECK ((longitude IS NULL) = (latitude IS NULL))
);
CREATE INDEX locations_region_idx ON locations (region);

CREATE TABLE location_visits (
  id text PRIMARY KEY,
  location_id text NOT NULL REFERENCES locations (id) ON DELETE RESTRICT,
  label text NOT NULL,
  date jsonb NOT NULL,
  date_label text NOT NULL,
  earliest date,
  latest date
);
CREATE INDEX location_visits_location_idx ON location_visits (location_id, earliest);

CREATE TABLE historical_events (
  id text PRIMARY KEY,
  display_order integer NOT NULL UNIQUE,
  title text NOT NULL,
  date jsonb NOT NULL,
  date_label text NOT NULL,
  earliest date,
  latest date,
  date_precision text NOT NULL CHECK (date_precision IN ('day', 'month', 'year', 'range', 'approximate', 'unknown')),
  summary text NOT NULL,
  significance text NOT NULL,
  narrative text[] NOT NULL,
  verification_status text NOT NULL CHECK (verification_status IN ('sourced', 'reviewed', 'disputed')),
  visit_id text REFERENCES location_visits (id) ON DELETE RESTRICT,
  CHECK (earliest IS NULL OR latest IS NULL OR latest >= earliest)
);
CREATE INDEX historical_events_dates_idx ON historical_events (earliest, latest);
CREATE INDEX historical_events_visit_idx ON historical_events (visit_id);

CREATE TABLE event_periods (
  event_id text NOT NULL REFERENCES historical_events (id) ON DELETE CASCADE,
  period_id text NOT NULL REFERENCES historical_periods (id) ON DELETE RESTRICT,
  PRIMARY KEY (event_id, period_id)
);
CREATE INDEX event_periods_period_idx ON event_periods (period_id);

CREATE TABLE event_locations (
  event_id text NOT NULL REFERENCES historical_events (id) ON DELETE CASCADE,
  location_id text NOT NULL REFERENCES locations (id) ON DELETE RESTRICT,
  role text NOT NULL CHECK (role IN ('primary', 'related')),
  PRIMARY KEY (event_id, location_id, role)
);
CREATE UNIQUE INDEX event_locations_one_primary ON event_locations (event_id) WHERE role = 'primary';
CREATE INDEX event_locations_location_idx ON event_locations (location_id);

CREATE TABLE journey_segments (
  id text PRIMARY KEY,
  departure_event_id text NOT NULL REFERENCES historical_events (id) ON DELETE RESTRICT,
  arrival_event_id text NOT NULL REFERENCES historical_events (id) ON DELETE RESTRICT,
  geometry_class text NOT NULL CHECK (geometry_class IN ('documented-path', 'illustrative', 'endpoints-only')),
  coordinates jsonb NOT NULL CHECK (jsonb_typeof(coordinates) = 'array' AND jsonb_array_length(coordinates) >= 2),
  method text,
  note text NOT NULL,
  CHECK (departure_event_id <> arrival_event_id)
);
CREATE INDEX journey_segments_departure_idx ON journey_segments (departure_event_id);
CREATE INDEX journey_segments_arrival_idx ON journey_segments (arrival_event_id);

CREATE TABLE segment_sources (
  segment_id text NOT NULL REFERENCES journey_segments (id) ON DELETE CASCADE,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  PRIMARY KEY (segment_id, source_id)
);

CREATE TABLE event_sources (
  event_id text NOT NULL REFERENCES historical_events (id) ON DELETE CASCADE,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  position integer NOT NULL,
  locator text NOT NULL,
  claim text NOT NULL,
  excerpt text,
  PRIMARY KEY (event_id, position),
  UNIQUE (event_id, source_id, claim, locator)
);
CREATE INDEX event_sources_source_idx ON event_sources (source_id);

CREATE TABLE historical_claim_variants (
  event_id text NOT NULL REFERENCES historical_events (id) ON DELETE CASCADE,
  claim_key text NOT NULL,
  alternative_text text NOT NULL,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  locator text NOT NULL,
  review_note text NOT NULL,
  PRIMARY KEY (event_id, claim_key, source_id)
);

CREATE TABLE literary_works (
  id text PRIMARY KEY,
  title text NOT NULL,
  english_title text NOT NULL,
  genre text NOT NULL CHECK (genre IN ('novel', 'poem', 'essay')),
  date jsonb NOT NULL,
  date_label text NOT NULL,
  earliest date,
  summary text NOT NULL,
  themes text[] NOT NULL,
  context text[] NOT NULL,
  significance text NOT NULL,
  characters jsonb NOT NULL DEFAULT '[]'
);
CREATE INDEX literary_works_genre_idx ON literary_works (genre);

CREATE TABLE literary_editions (
  id text PRIMARY KEY,
  work_id text NOT NULL REFERENCES literary_works (id) ON DELETE CASCADE,
  language text NOT NULL CHECK (language IN ('es', 'en', 'tl')),
  title text NOT NULL,
  translator text,
  year text NOT NULL,
  rights text NOT NULL,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  url text,
  full_text text[],
  position integer NOT NULL
);
CREATE INDEX literary_editions_work_idx ON literary_editions (work_id, position);

CREATE TABLE work_sections (
  id text PRIMARY KEY,
  work_id text NOT NULL REFERENCES literary_works (id) ON DELETE CASCADE,
  number integer NOT NULL,
  label text NOT NULL,
  title text NOT NULL,
  summary text,
  locator text,
  UNIQUE (work_id, number)
);

CREATE TABLE work_sources (
  work_id text NOT NULL REFERENCES literary_works (id) ON DELETE CASCADE,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  position integer NOT NULL,
  locator text NOT NULL,
  claim text NOT NULL,
  excerpt text,
  PRIMARY KEY (work_id, position)
);

CREATE TABLE event_literary_works (
  event_id text NOT NULL REFERENCES historical_events (id) ON DELETE CASCADE,
  work_id text NOT NULL REFERENCES literary_works (id) ON DELETE RESTRICT,
  relation text NOT NULL CHECK (relation IN ('written', 'published', 'discussed', 'context')),
  PRIMARY KEY (event_id, work_id, relation)
);
CREATE INDEX event_literary_works_work_idx ON event_literary_works (work_id);

-- Media tables exist for lawful, rights-cleared assets; none are published yet.
CREATE TABLE media_assets (
  id text PRIMARY KEY,
  local_path text NOT NULL,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  creator text,
  date jsonb,
  alt text NOT NULL,
  caption text NOT NULL,
  license text NOT NULL,
  rights_url text,
  attribution text NOT NULL,
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0)
);
CREATE TABLE event_media (
  event_id text NOT NULL REFERENCES historical_events (id) ON DELETE CASCADE,
  media_id text NOT NULL REFERENCES media_assets (id) ON DELETE RESTRICT,
  position integer NOT NULL,
  PRIMARY KEY (event_id, media_id)
);
CREATE TABLE work_media (
  work_id text NOT NULL REFERENCES literary_works (id) ON DELETE CASCADE,
  media_id text NOT NULL REFERENCES media_assets (id) ON DELETE RESTRICT,
  position integer NOT NULL,
  PRIMARY KEY (work_id, media_id)
);

CREATE TABLE study_guides (
  id text PRIMARY KEY,
  title text NOT NULL,
  topic text NOT NULL,
  work_id text REFERENCES literary_works (id) ON DELETE RESTRICT,
  summary text NOT NULL,
  position integer NOT NULL
);
CREATE INDEX study_guides_work_idx ON study_guides (work_id);

CREATE TABLE guide_sections (
  id text NOT NULL,
  guide_id text NOT NULL REFERENCES study_guides (id) ON DELETE CASCADE,
  position integer NOT NULL,
  kind text NOT NULL CHECK (kind IN ('guide', 'discussion', 'relevance', 'reflection')),
  heading text NOT NULL,
  body text[] NOT NULL,
  author text,
  PRIMARY KEY (guide_id, id),
  CHECK (kind <> 'reflection' OR author IS NOT NULL)
);

CREATE TABLE guide_sources (
  guide_id text NOT NULL,
  section_id text NOT NULL,
  position integer NOT NULL,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  locator text NOT NULL,
  claim text NOT NULL,
  excerpt text,
  PRIMARY KEY (guide_id, section_id, position),
  FOREIGN KEY (guide_id, section_id) REFERENCES guide_sections (guide_id, id) ON DELETE CASCADE
);

CREATE TABLE quizzes (
  id text PRIMARY KEY,
  title text NOT NULL,
  topic text NOT NULL,
  description text NOT NULL,
  position integer NOT NULL
);

CREATE TABLE quiz_questions (
  quiz_id text NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
  id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('mcq', 'identification')),
  prompt text NOT NULL,
  explanation text NOT NULL,
  position integer NOT NULL,
  points integer NOT NULL CHECK (points > 0),
  PRIMARY KEY (quiz_id, id)
);

-- `correct` is server-only: never selected by public quiz queries.
CREATE TABLE quiz_options (
  quiz_id text NOT NULL,
  question_id text NOT NULL,
  id text NOT NULL,
  label text NOT NULL,
  position integer NOT NULL,
  correct boolean NOT NULL DEFAULT false,
  PRIMARY KEY (quiz_id, question_id, id),
  FOREIGN KEY (quiz_id, question_id) REFERENCES quiz_questions (quiz_id, id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX quiz_options_one_correct ON quiz_options (quiz_id, question_id) WHERE correct;

CREATE TABLE identification_answers (
  quiz_id text NOT NULL,
  question_id text NOT NULL,
  accepted_answer text NOT NULL,
  normalized_answer text NOT NULL,
  position integer NOT NULL,
  PRIMARY KEY (quiz_id, question_id, normalized_answer),
  FOREIGN KEY (quiz_id, question_id) REFERENCES quiz_questions (quiz_id, id) ON DELETE CASCADE
);

CREATE TABLE question_sources (
  quiz_id text NOT NULL,
  question_id text NOT NULL,
  position integer NOT NULL,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  locator text NOT NULL,
  claim text NOT NULL,
  excerpt text,
  PRIMARY KEY (quiz_id, question_id, position),
  FOREIGN KEY (quiz_id, question_id) REFERENCES quiz_questions (quiz_id, id) ON DELETE CASCADE
);

CREATE TABLE dilemma_scenarios (
  id text PRIMARY KEY,
  title text NOT NULL,
  setting text NOT NULL,
  summary text NOT NULL,
  context text[] NOT NULL,
  actual_history text[] NOT NULL,
  disclaimer text NOT NULL,
  version integer NOT NULL,
  start_node_id text NOT NULL,
  position integer NOT NULL
);

CREATE TABLE dilemma_nodes (
  scenario_id text NOT NULL REFERENCES dilemma_scenarios (id) ON DELETE CASCADE,
  id text NOT NULL,
  title text NOT NULL,
  narrative text[] NOT NULL,
  reflection text,
  terminal boolean NOT NULL,
  position integer NOT NULL,
  PRIMARY KEY (scenario_id, id)
);

-- Scenario and start node reference each other; the deferred FK lets both be inserted in one transaction.
ALTER TABLE dilemma_scenarios
  ADD CONSTRAINT dilemma_scenarios_start_node_fk FOREIGN KEY (id, start_node_id)
  REFERENCES dilemma_nodes (scenario_id, id) DEFERRABLE INITIALLY DEFERRED;

-- Composite FKs guarantee both endpoints belong to the same scenario.
CREATE TABLE dilemma_choices (
  scenario_id text NOT NULL REFERENCES dilemma_scenarios (id) ON DELETE CASCADE,
  id text NOT NULL,
  from_node_id text NOT NULL,
  to_node_id text NOT NULL,
  label text NOT NULL,
  hypothetical_consequence text NOT NULL,
  position integer NOT NULL,
  PRIMARY KEY (scenario_id, id),
  FOREIGN KEY (scenario_id, from_node_id) REFERENCES dilemma_nodes (scenario_id, id) ON DELETE CASCADE,
  FOREIGN KEY (scenario_id, to_node_id) REFERENCES dilemma_nodes (scenario_id, id) ON DELETE CASCADE,
  CHECK (from_node_id <> to_node_id)
);

CREATE TABLE scenario_sources (
  scenario_id text NOT NULL REFERENCES dilemma_scenarios (id) ON DELETE CASCADE,
  position integer NOT NULL,
  source_id text NOT NULL REFERENCES historical_sources (id) ON DELETE RESTRICT,
  locator text NOT NULL,
  claim text NOT NULL,
  excerpt text,
  PRIMARY KEY (scenario_id, position)
);

-- Read-only API role (created by scripts/pg-local.mjs locally, by the operator in hosted databases).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rizal_api') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO rizal_api';
    EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA public TO rizal_api';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO rizal_api';
  END IF;
END
$$;

-- Down Migration
DROP TABLE IF EXISTS scenario_sources, dilemma_choices CASCADE;
ALTER TABLE IF EXISTS dilemma_scenarios DROP CONSTRAINT IF EXISTS dilemma_scenarios_start_node_fk;
DROP TABLE IF EXISTS dilemma_nodes, dilemma_scenarios, question_sources, identification_answers, quiz_options,
  quiz_questions, quizzes, guide_sources, guide_sections, study_guides, work_media, event_media, media_assets,
  event_literary_works, work_sources, work_sections, literary_editions, literary_works, historical_claim_variants,
  event_sources, segment_sources, journey_segments, event_locations, event_periods, historical_events,
  location_visits, locations, historical_periods, historical_sources, content_release CASCADE;
