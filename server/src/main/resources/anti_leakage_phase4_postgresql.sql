-- For installations managing the schema separately from Hibernate ddl-auto=update.
BEGIN;
CREATE TABLE IF NOT EXISTS platform_settings (
    id bigint PRIMARY KEY CHECK (id = 1),
    version bigint NOT NULL DEFAULT 0,
    commercial_fees_enabled boolean NOT NULL DEFAULT false,
    cashback_enabled boolean NOT NULL DEFAULT false,
    cashback_rate_of_commission numeric(5,4) NOT NULL DEFAULT 0.20,
    cashback_min bigint NOT NULL DEFAULT 50000,
    cashback_max bigint NOT NULL DEFAULT 150000,
    CHECK (NOT cashback_enabled OR commercial_fees_enabled),
    CHECK (cashback_rate_of_commission > 0 AND cashback_rate_of_commission <= 1),
    CHECK (cashback_min > 0 AND cashback_max >= cashback_min)
);
INSERT INTO platform_settings (id, version, commercial_fees_enabled, cashback_enabled,
    cashback_rate_of_commission, cashback_min, cashback_max)
VALUES (1, 0, false, false, 0.20, 50000, 150000) ON CONFLICT DO NOTHING;

ALTER TABLE contracts
    ADD COLUMN IF NOT EXISTS commercial_fees_enabled boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS drafting_overlap varchar(64),
    ADD COLUMN IF NOT EXISTS drafting_ip_hash varchar(64),
    ADD COLUMN IF NOT EXISTS drafting_device_hash varchar(64);
ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS tenant_cashback_amount bigint NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS cashback_card_hash varchar(64),
    ADD COLUMN IF NOT EXISTS cashback_eligible_at timestamptz;
CREATE INDEX IF NOT EXISTS ix_cashback_card ON invoices (cashback_card_hash, cashback_eligible_at);
CREATE INDEX IF NOT EXISTS ix_cashback_contract ON invoices (contract_id, cashback_eligible_at);
COMMIT;
