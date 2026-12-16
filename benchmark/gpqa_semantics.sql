-- The offline importer runs on a private Unix socket in the dedicated qwentum database.
BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL lock_timeout = '2s';
CREATE SCHEMA IF NOT EXISTS gpqa;
CREATE TABLE IF NOT EXISTS gpqa.observation (
    source text NOT NULL, trial text NOT NULL, lane text NOT NULL, arm text NOT NULL, question text NOT NULL,
    strict text NOT NULL CHECK (strict IN ('correct','wrong','invalid','unfinished')),
    evidence text NOT NULL CHECK (evidence ~ '^[0-9a-f]{64}$'),
    stream text, basis text NOT NULL, case_id text,
    PRIMARY KEY (source, trial)
);
CREATE TABLE IF NOT EXISTS gpqa.reading (
    source text NOT NULL, trial text NOT NULL, rule text NOT NULL,
    ballot_id text NOT NULL, ballot text NOT NULL, reviewers integer NOT NULL CHECK (reviewers >= 0),
    reasons jsonb NOT NULL, interpretation text NOT NULL,
    semantic text NOT NULL CHECK (semantic IN ('correct','wrong','unfinished','pending','unavailable',
                                              'unclear','conflict','disagreement')),
    recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
    PRIMARY KEY (source, trial, rule, ballot_id),
    FOREIGN KEY (source, trial) REFERENCES gpqa.observation
);
CREATE INDEX IF NOT EXISTS gpqa_panel ON gpqa.observation(source, lane, arm, question);
CREATE INDEX IF NOT EXISTS gpqa_review ON gpqa.observation(case_id) WHERE case_id IS NOT NULL;
CREATE TEMP TABLE packets (encoded text) ON COMMIT DROP;
COPY packets FROM STDIN;
-- PAYLOAD
\.
CREATE TEMP TABLE incoming ON COMMIT DROP AS
SELECT x->>'source' AS source, x->>'trial' AS trial, x->>'lane' AS lane, x->>'arm' AS arm,
       x->>'question' AS question, x->>'strict' AS strict, x->>'evidence' AS evidence,
       x->>'stream' AS stream, x->>'basis' AS basis, x->>'case' AS case_id,
       x->>'rule' AS rule, x->>'ballot_id' AS ballot_id, x->>'ballot' AS ballot,
       (x->>'reviewers')::integer AS reviewers, x->'reasons' AS reasons,
       x->>'interpretation' AS interpretation, x->>'semantic' AS semantic
FROM (SELECT convert_from(decode(encoded, 'hex'), 'UTF8')::jsonb AS x FROM packets) t;
INSERT INTO gpqa.observation
SELECT source, trial, lane, arm, question, strict, evidence, stream, basis, case_id
FROM incoming ON CONFLICT DO NOTHING;
INSERT INTO gpqa.reading
SELECT source, trial, rule, ballot_id, ballot, reviewers, reasons, interpretation, semantic
FROM incoming ON CONFLICT DO NOTHING;
-- Reject any collision with an earlier observation or interpretation, including nullable columns.
DO $$
BEGIN
    IF EXISTS (SELECT * FROM incoming EXCEPT
                SELECT o.*, r.rule, r.ballot_id, r.ballot, r.reviewers, r.reasons, r.interpretation, r.semantic
                FROM gpqa.observation o JOIN gpqa.reading r USING (source, trial))
    THEN RAISE EXCEPTION 'Conflicting GPQA evidence or interpretation'; END IF;
END $$;
CREATE OR REPLACE VIEW gpqa.current_reading AS
SELECT DISTINCT ON (source, trial, rule) *
FROM gpqa.observation JOIN gpqa.reading USING (source, trial)
ORDER BY source, trial, rule, reviewers DESC, recorded_at DESC, ballot_id;
COMMIT;
