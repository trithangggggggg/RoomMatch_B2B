-- Apply after payment_flow_postgresql.sql and anti_leakage_phase1_postgresql.sql.
-- Run with application writers stopped. The scheduler rechecks all eligible rows at startup.
BEGIN;
ALTER TABLE rental_requests ADD COLUMN IF NOT EXISTS deposit_confirmed_at timestamp;
UPDATE rental_requests AS r
SET deposit_confirmed_at = a.confirmed_at
FROM (
    SELECT entity_id, max(created_at) AS confirmed_at
    FROM audit_logs WHERE entity_type = 'RentalRequest' AND action = 'CONFIRM_DEPOSIT'
    GROUP BY entity_id
) AS a
WHERE r.id = a.entity_id AND r.deposit_confirmed_at IS NULL;

ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 0,
    ALTER COLUMN payout_status TYPE varchar(32),
    ADD COLUMN IF NOT EXISTS disbursement_unlock_at timestamptz,
    ADD COLUMN IF NOT EXISTS checked_in_at timestamptz,
    ADD COLUMN IF NOT EXISTS disputed_at timestamptz,
    ADD COLUMN IF NOT EXISTS sla_deadline_at timestamptz,
    ADD COLUMN IF NOT EXISTS dispute_reason varchar(1000),
    ADD COLUMN IF NOT EXISTS settlement_note varchar(1000),
    ADD COLUMN IF NOT EXISTS cancelled_before_start boolean,
    ADD COLUMN IF NOT EXISTS false_claim_restriction_through date,
    ADD COLUMN IF NOT EXISTS refund_amount double precision;

ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_status_check;
ALTER TABLE invoices ADD CONSTRAINT invoices_status_check
    CHECK (status IN ('UNPAID','OVERDUE','PENDING_CONFIRM','PAID','CANCELLED'));
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS invoices_payout_status_check;
ALTER TABLE invoices ADD CONSTRAINT invoices_payout_status_check
    CHECK (payout_status IN ('NOT_APPLICABLE','PENDING','WAITING_CHECKIN',
        'READY_FOR_DISBURSEMENT','DISPUTED','DISBURSED','REFUNDED','PARTIALLY_REFUNDED'));

-- Do not reopen terminal payouts. The server flags terminated legacy leases for review.
UPDATE invoices AS i
SET payout_status = 'WAITING_CHECKIN',
    disbursement_unlock_at = (c.start_date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') + INTERVAL '48 hours',
    version = i.version + 1
FROM contracts AS c
WHERE i.contract_id = c.id AND i.is_first_invoice IS TRUE AND i.payment_recipient = 'PLATFORM'
    AND i.status = 'PAID' AND i.payout_status = 'PENDING' AND c.status IN ('ACTIVE', 'EXPIRED');
CREATE INDEX IF NOT EXISTS ix_invoice_unlock ON invoices(payout_status, disbursement_unlock_at);
CREATE INDEX IF NOT EXISTS ix_contracts_room_created ON contracts(room_id, created_at);
COMMIT;
