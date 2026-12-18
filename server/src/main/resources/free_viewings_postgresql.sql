-- For installations using ddl-auto=validate. Leave historical rows untouched.
ALTER TABLE rental_requests ADD COLUMN IF NOT EXISTS hold_stage varchar(24);
ALTER TABLE rental_requests ADD COLUMN IF NOT EXISTS stage_deadline timestamptz;
ALTER TABLE rental_requests ADD COLUMN IF NOT EXISTS viewing_at timestamptz;
