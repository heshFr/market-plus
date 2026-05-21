CREATE TABLE "event_classifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"is_market_moving" boolean NOT NULL,
	"classifier_confidence" real,
	"implied_assets" text[] DEFAULT '{}' NOT NULL,
	"implied_asset_class" varchar(20),
	"urgency" varchar(10) NOT NULL,
	"classifier_model" varchar(40) NOT NULL,
	"latency_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_classifications_event_id_unique" UNIQUE("event_id")
);
--> statement-breakpoint
CREATE TABLE "prediction_chains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"insight_id" uuid NOT NULL,
	"stages" jsonb NOT NULL,
	"retrieved_precedents" uuid[] DEFAULT '{}' NOT NULL,
	"macro_snapshot" jsonb,
	"total_latency_ms" integer,
	"total_cost_usd" numeric(8, 5),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prediction_chains_insight_id_unique" UNIQUE("insight_id")
);
--> statement-breakpoint
CREATE TABLE "outcomes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"insight_id" uuid NOT NULL,
	"symbol" varchar(20) NOT NULL,
	"predicted_direction" varchar(10) NOT NULL,
	"predicted_horizon" varchar(12) NOT NULL,
	"horizon_ends_at" timestamp with time zone NOT NULL,
	"price_at_prediction" numeric(18, 6) NOT NULL,
	"price_at_horizon" numeric(18, 6),
	"realized_direction" varchar(10),
	"hit" boolean,
	"return_pct" numeric(8, 4),
	"resolved_at" timestamp with time zone,
	"resolution_source" varchar(20),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outcomes_insight_id_unique" UNIQUE("insight_id")
);
--> statement-breakpoint
CREATE TABLE "model_calibration" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bucket_key" text NOT NULL,
	"category" varchar(40) NOT NULL,
	"asset_class" varchar(20) NOT NULL,
	"horizon" varchar(12) NOT NULL,
	"model" varchar(40) NOT NULL,
	"n_predictions" integer DEFAULT 0 NOT NULL,
	"n_resolved" integer DEFAULT 0 NOT NULL,
	"n_hits" integer DEFAULT 0 NOT NULL,
	"hit_rate" real DEFAULT 0 NOT NULL,
	"brier_score" real,
	"confidence_correction" real DEFAULT 1 NOT NULL,
	"window_days" integer DEFAULT 90 NOT NULL,
	"last_updated" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_calibration_bucket_key_unique" UNIQUE("bucket_key")
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh_key" text NOT NULL,
	"auth_key" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscriptions_user_endpoint_unq" UNIQUE("user_id","endpoint")
);
--> statement-breakpoint
CREATE TABLE "nse_trading_calendar" (
	"trading_date" date PRIMARY KEY NOT NULL,
	"is_holiday" boolean DEFAULT false NOT NULL,
	"holiday_name" text,
	"session_open" timestamp with time zone,
	"session_close" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"actor" varchar(20) NOT NULL,
	"action" varchar(40) NOT NULL,
	"target_type" varchar(40),
	"target_id" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "preferred_broker" varchar(20);--> statement-breakpoint
ALTER TABLE "watchlist_items" ADD COLUMN "alert_threshold_pct" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "classified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "deep_analyzed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "ingestion_lag_ms" integer;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "is_scheduled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "parent_event_id" uuid;--> statement-breakpoint
ALTER TABLE "insights" ADD COLUMN "raw_confidence" real;--> statement-breakpoint
ALTER TABLE "insights" ADD COLUMN "calibrated_confidence" real;--> statement-breakpoint
ALTER TABLE "insights" ADD COLUMN "calibration_bucket_key" text;--> statement-breakpoint
ALTER TABLE "insights" ADD COLUMN "asset_class" varchar(20);--> statement-breakpoint
ALTER TABLE "event_classifications" ADD CONSTRAINT "event_classifications_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prediction_chains" ADD CONSTRAINT "prediction_chains_insight_id_insights_id_fk" FOREIGN KEY ("insight_id") REFERENCES "public"."insights"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outcomes" ADD CONSTRAINT "outcomes_insight_id_insights_id_fk" FOREIGN KEY ("insight_id") REFERENCES "public"."insights"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_classifications_urgency_idx" ON "event_classifications" USING btree ("urgency");--> statement-breakpoint
CREATE INDEX "event_classifications_market_moving_idx" ON "event_classifications" USING btree ("is_market_moving");--> statement-breakpoint
CREATE INDEX "event_classifications_created_idx" ON "event_classifications" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "prediction_chains_created_idx" ON "prediction_chains" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "outcomes_symbol_idx" ON "outcomes" USING btree ("symbol");--> statement-breakpoint
CREATE INDEX "outcomes_resolved_at_idx" ON "outcomes" USING btree ("resolved_at");--> statement-breakpoint
CREATE INDEX "outcomes_pending_horizon_idx" ON "outcomes" USING btree ("horizon_ends_at") WHERE resolved_at IS NULL;--> statement-breakpoint
CREATE INDEX "outcomes_hit_idx" ON "outcomes" USING btree ("hit");--> statement-breakpoint
CREATE INDEX "model_calibration_category_idx" ON "model_calibration" USING btree ("category");--> statement-breakpoint
CREATE INDEX "model_calibration_horizon_idx" ON "model_calibration" USING btree ("horizon");--> statement-breakpoint
CREATE INDEX "push_subscriptions_user_idx" ON "push_subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_log_user_idx" ON "audit_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_log_action_idx" ON "audit_log" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_log_created_idx" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "watchlist_items_symbol_idx" ON "watchlist_items" USING btree ("symbol");--> statement-breakpoint
CREATE INDEX "events_is_scheduled_idx" ON "events" USING btree ("is_scheduled");--> statement-breakpoint
CREATE INDEX "events_parent_idx" ON "events" USING btree ("parent_event_id");--> statement-breakpoint
CREATE INDEX "insights_calibrated_conf_idx" ON "insights" USING btree ("calibrated_confidence");--> statement-breakpoint
CREATE INDEX "insights_calibration_bucket_idx" ON "insights" USING btree ("calibration_bucket_key");--> statement-breakpoint
CREATE INDEX "insights_asset_class_idx" ON "insights" USING btree ("asset_class");

-- ===== Self-FK on events.parent_event_id (Drizzle self-FK is awkward; SQL is cleaner) =====
ALTER TABLE "events"
  ADD CONSTRAINT "events_parent_event_id_fkey"
  FOREIGN KEY ("parent_event_id") REFERENCES "events"("id") ON DELETE SET NULL;

-- ===== RLS: user-scoped new tables =====
-- push_subscriptions
ALTER TABLE "push_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "push_subscriptions" FORCE ROW LEVEL SECURITY;

CREATE POLICY "push_subscriptions_owner_select" ON "push_subscriptions"
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "push_subscriptions_owner_insert" ON "push_subscriptions"
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "push_subscriptions_owner_update" ON "push_subscriptions"
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "push_subscriptions_owner_delete" ON "push_subscriptions"
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ===== RLS: system-owned new tables (no SELECT for authenticated; service-role only) =====
ALTER TABLE "event_classifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_classifications" FORCE ROW LEVEL SECURITY;

ALTER TABLE "prediction_chains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prediction_chains" FORCE ROW LEVEL SECURITY;

ALTER TABLE "outcomes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "outcomes" FORCE ROW LEVEL SECURITY;

ALTER TABLE "model_calibration" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "model_calibration" FORCE ROW LEVEL SECURITY;

ALTER TABLE "nse_trading_calendar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "nse_trading_calendar" FORCE ROW LEVEL SECURITY;

ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;

-- No SELECT policies for `authenticated` on system-owned tables.
-- Service role bypasses RLS by default. tRPC procedures using service role
-- are the only path that reads/writes these tables.
