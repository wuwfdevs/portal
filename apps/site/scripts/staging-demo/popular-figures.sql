-- Demonstration daily figures for "Most popular" on STAGING (wuwf-site-staging) only. Owner, 2026-12-07: staging is test data, seed it.
--
-- The List's Most popular order reads only `analytics_content_days` (with a `total` row per day in `analytics_site_days`, or the day is not
-- read), ranks the window ending yesterday (station time), and leaves out anything published before the window began. Staging has no nightly
-- rollup (it runs on production deployments) and its newest story was weeks old, so this script, rerun whenever the list goes blank:
--   1. moves the nine demonstration stories' publication dates into the last four days, keeping their order (their stored paths keep the old
--      date: a path is set once and never recomputed, so a demonstration story's address and its date differ);
--   2. replaces the `preview` PostHog rows for the last seven days with made-up totals for those stories and a few migrated ones (which the
--      publication cut-off leaves out, as it would in real life).
--
-- Run it through the Supabase connector (or psql) against staging. It refuses any database without the demonstration story 900002, so it
-- does nothing on production (empty until launch). A later real backfill (`pnpm analytics:backfill --env preview`) replaces these days.
-- The ranking is cached for an hour (tag `popular`), so a page shows the new figures within the hour.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM posts WHERE id = 900002 AND title LIKE 'A demonstration story%') THEN
    RAISE EXCEPTION 'Not the staging database (no demonstration story 900002): nothing changed';
  END IF;
END $$;

BEGIN;

-- Yesterday in station time.
CREATE TEMP TABLE seed_clock ON COMMIT DROP AS
  SELECT ((now() AT TIME ZONE 'America/Chicago')::date - 1) AS yesterday;

-- The demonstration stories, newest first, and the day (counted back from yesterday) each is now published on, at 7 a.m. station time plus an
-- hour per place so the order holds within a day.
CREATE TEMP TABLE seed_stories ON COMMIT DROP AS
  SELECT s.id, s.back, s.place,
         (((SELECT yesterday FROM seed_clock) - s.back)::timestamp + time '07:00' + (s.place * interval '1 hour')) AT TIME ZONE 'America/Chicago' AS published_at
  FROM (VALUES (900002, 0, 3), (233, 0, 2), (243, 0, 1), (234, 1, 3), (242, 1, 2), (235, 1, 1), (236, 2, 2), (237, 2, 1), (238, 3, 1)) AS s(id, back, place)
  WHERE EXISTS (SELECT 1 FROM posts p WHERE p.id = s.id);

UPDATE posts p SET published_at = s.published_at FROM seed_stories s WHERE p.id = s.id;
UPDATE _posts_v v SET version_published_at = s.published_at FROM seed_stories s WHERE v.parent_id = s.id AND v.latest;

-- Each story's readers per day: a peak the day it is published, then fading. `weight` sets how popular it is.
CREATE TEMP TABLE seed_weights ON COMMIT DROP AS
  SELECT * FROM (VALUES (243, 1.0), (242, 0.85), (233, 0.7), (234, 0.6), (900002, 0.45), (235, 0.4), (236, 0.3), (237, 0.25), (238, 0.2),
                        (215, 0.9), (37, 0.6), (75, 0.5)) AS w(id, weight)
  WHERE EXISTS (SELECT 1 FROM posts p WHERE p.id = w.id);

CREATE TEMP TABLE seed_rows ON COMMIT DROP AS
  SELECT d.day, w.id AS content_id,
         greatest(0, round(w.weight * 220 * CASE
           WHEN s.id IS NULL THEN 0.35                                         -- a migrated story: steady, low
           WHEN d.day < (SELECT yesterday FROM seed_clock) - s.back THEN 0      -- not yet published
           ELSE power(0.55, d.day - ((SELECT yesterday FROM seed_clock) - s.back)) END))::int AS views  -- fading from the day it is published
  FROM generate_series((SELECT yesterday FROM seed_clock) - 6, (SELECT yesterday FROM seed_clock), interval '1 day') AS g(ts)
  CROSS JOIN LATERAL (SELECT g.ts::date AS day) d
  CROSS JOIN seed_weights w
  LEFT JOIN seed_stories s ON s.id = w.id;

DELETE FROM analytics_content_days WHERE environment = 'preview' AND source = 'posthog'
  AND day BETWEEN (SELECT yesterday FROM seed_clock) - 6 AND (SELECT yesterday FROM seed_clock);
DELETE FROM analytics_site_days WHERE environment = 'preview' AND source = 'posthog'
  AND day BETWEEN (SELECT yesterday FROM seed_clock) - 6 AND (SELECT yesterday FROM seed_clock);

INSERT INTO analytics_content_days (day, environment, source, content_type, content_id, views, uniques, quality_views, attention_views,
  read_seconds, listen_seconds, watch_seconds, scroll_pct_sum, engaged_reads, audio_starts, audio_completes, video_starts, video_completes,
  appeals_seen, appeals_clicked, support_sessions, session_views, recirculated, updated_at)
SELECT day, 'preview', 'posthog', 'post', content_id, views, round(views * 0.85)::int, round(views * 0.6)::int, round(views * 0.8)::int,
  views * 75, 0, 0, views * 55, round(views * 0.45)::int, 0, 0, 0, 0, round(views * 0.3)::int, 0, 0, views, round(views * 0.25)::int, now()
FROM seed_rows WHERE views > 0;

INSERT INTO analytics_site_days (day, environment, source, dimension, value, views, uniques, sessions, recirculated, quality_views,
  read_seconds, listen_seconds, watch_seconds, updated_at)
SELECT d.day, 'preview', 'posthog', 'total', 'all', coalesce(sum(r.views), 0) * 3, round(coalesce(sum(r.views), 0) * 2.2)::int,
  round(coalesce(sum(r.views), 0) * 1.9)::int, round(coalesce(sum(r.views), 0) * 0.6)::int, round(coalesce(sum(r.views), 0) * 1.7)::int,
  coalesce(sum(r.views), 0) * 200, 0, 0, now()
FROM (SELECT g::date AS day FROM generate_series((SELECT yesterday FROM seed_clock) - 6, (SELECT yesterday FROM seed_clock), interval '1 day') g) d
LEFT JOIN seed_rows r ON r.day = d.day
GROUP BY d.day;

COMMIT;
