-- Install before starting deployments configured with ddl-auto=validate.
ALTER TABLE contracts
    ADD COLUMN IF NOT EXISTS admin_notes text,
    ADD COLUMN IF NOT EXISTS signed_tenant_phone varchar(255),
    ADD COLUMN IF NOT EXISTS signed_landlord_phone varchar(255),
    ADD COLUMN IF NOT EXISTS document_style varchar(255),
    ADD COLUMN IF NOT EXISTS document_title varchar(255),
    ADD COLUMN IF NOT EXISTS custom_terms text,
    ADD COLUMN IF NOT EXISTS landlord_ink text,
    ADD COLUMN IF NOT EXISTS tenant_ink text,
    ADD COLUMN IF NOT EXISTS landlord_signed_at timestamptz,
    ADD COLUMN IF NOT EXISTS tenant_signed_at timestamptz,
    ADD COLUMN IF NOT EXISTS signed_landlord_name varchar(255),
    ADD COLUMN IF NOT EXISTS signed_tenant_name varchar(255),
    ADD COLUMN IF NOT EXISTS signed_room_address text;
CREATE TABLE IF NOT EXISTS contract_pages (
    contract_id bigint NOT NULL REFERENCES contracts(id),
    page_number integer NOT NULL,
    jpeg text NOT NULL,
    PRIMARY KEY (contract_id, page_number)
);
