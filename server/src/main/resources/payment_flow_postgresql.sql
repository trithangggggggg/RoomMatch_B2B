-- Apply once before deploying the new server to an existing PostgreSQL database.
-- Historical invoices keep their original landlord recipient. Do not infer old deposits.
BEGIN;
ALTER TABLE rental_requests
    ADD COLUMN IF NOT EXISTS deposit_amount double precision,
    ADD COLUMN IF NOT EXISTS payment_proof_url text;

ALTER TABLE rental_requests DROP CONSTRAINT IF EXISTS rental_requests_status_check;
ALTER TABLE rental_requests ADD CONSTRAINT rental_requests_status_check
    CHECK (status IN ('PENDING','ACCEPTED','REJECTED','CANCELLED','DEPOSIT_SUBMITTED',
                      'DEPOSIT_CONFIRMED','DISBURSED','REFUNDED'));

ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS is_first_invoice boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS payment_recipient varchar(20) DEFAULT 'LANDLORD',
    ADD COLUMN IF NOT EXISTS viewing_request_id bigint REFERENCES rental_requests(id),
    ADD COLUMN IF NOT EXISTS viewing_deposit_credit double precision DEFAULT 0,
    ADD COLUMN IF NOT EXISTS platform_commission_rate double precision DEFAULT 0,
    ADD COLUMN IF NOT EXISTS platform_commission_amount double precision DEFAULT 0,
    ADD COLUMN IF NOT EXISTS landlord_payout_amount double precision DEFAULT 0,
    ADD COLUMN IF NOT EXISTS payout_status varchar(20) DEFAULT 'NOT_APPLICABLE',
    ADD COLUMN IF NOT EXISTS payout_at timestamp;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_one_credit ON invoices(viewing_request_id) WHERE viewing_request_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_one_first ON invoices(contract_id) WHERE is_first_invoice IS TRUE;
COMMIT;
