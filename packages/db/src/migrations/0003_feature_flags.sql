-- NOTE: this migration was hand-written. Run `pnpm db:generate` next time you
-- modify schema; that will rewrite meta/0003_snapshot.json to reflect the new
-- structure. Until then, the snapshot file may be missing — that's fine for
-- `pnpm db:migrate`, but `drizzle-kit generate` will refuse to add new migrations
-- until snapshot is regenerated.

CREATE TABLE IF NOT EXISTS "feature_flags" (
    "key" text PRIMARY KEY NOT NULL,
    "enabled" boolean NOT NULL DEFAULT false,
    "description" text,
    "config" jsonb NOT NULL DEFAULT '{}'::jsonb,
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    "updated_by" text
);

-- Service-owned, never user-readable directly; tRPC reads via service role.
ALTER TABLE "feature_flags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "feature_flags" FORCE ROW LEVEL SECURITY;

-- Seed the kill switches from spec §9C with safe defaults.
INSERT INTO "feature_flags" ("key", "enabled", "description", "updated_by")
VALUES
  ('deep_reasoner_enabled', true,  'Spec §9C — when false, only fast classifier runs', 'system'),
  ('notifications_enabled', true,  'Spec §9C — when false, suppress push/email/telegram (in_app still writes)', 'system'),
  ('public_track_record',   false, 'Spec §9C — flip on at launch; default OFF', 'system'),
  ('realtime_enabled',      true,  'Spec §9C — when false, fall back to polled prices', 'system')
ON CONFLICT (key) DO NOTHING;
