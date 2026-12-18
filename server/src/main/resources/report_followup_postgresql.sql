-- Additive migration for deployments using ddl-auto=validate. Legacy notes stay private.
ALTER TABLE reports ADD COLUMN IF NOT EXISTS public_reply text;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS processed_at timestamp;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS processed_by bigint;
CREATE INDEX IF NOT EXISTS ix_report_history ON reports (reporter_id, id DESC);
