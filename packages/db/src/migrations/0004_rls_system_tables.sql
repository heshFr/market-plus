-- Hand-written migration. Closes the known §8D gap: events, insights, and
-- assets were declared system-owned in the spec but Plan 01 only enabled RLS
-- on new tables. This migration brings the three pre-existing tables under
-- forced RLS so the API can ONLY mutate them via service_role.
--
-- IMPORTANT: before applying, confirm every API code path that touches these
-- tables uses the service-role client (apps/api/src/trpc/init.ts). Direct
-- queries from an authenticated JWT context will start failing after this
-- migration runs.
--
-- After applying, `verify-migration.ts` will include these three tables in
-- its `systemOwnedTables` list.

ALTER TABLE IF EXISTS "events"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "events"   FORCE ROW LEVEL SECURITY;

ALTER TABLE IF EXISTS "insights" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "insights" FORCE ROW LEVEL SECURITY;

ALTER TABLE IF EXISTS "assets"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "assets"   FORCE ROW LEVEL SECURITY;

-- Public-read access for assets (the universe is meant to be discoverable):
DROP POLICY IF EXISTS "assets_public_read" ON "assets";
CREATE POLICY "assets_public_read" ON "assets" FOR SELECT USING (true);

-- Public-read access for events + insights so the /track-record page can SSR
-- them via an unauthenticated client. Mutations remain service-role-only.
DROP POLICY IF EXISTS "events_public_read" ON "events";
CREATE POLICY "events_public_read" ON "events" FOR SELECT USING (true);

DROP POLICY IF EXISTS "insights_public_read" ON "insights";
CREATE POLICY "insights_public_read" ON "insights" FOR SELECT USING (true);
