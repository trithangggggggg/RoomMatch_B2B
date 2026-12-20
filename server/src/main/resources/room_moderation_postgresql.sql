-- For installations managing the schema separately from Hibernate ddl-auto=update.
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS hidden_by_admin BOOLEAN;
