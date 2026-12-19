-- For installations managing the schema separately from Hibernate ddl-auto=update.
CREATE TABLE IF NOT EXISTS help_publications (
    id BIGINT PRIMARY KEY,
    version BIGINT NOT NULL,
    content TEXT NOT NULL
);
