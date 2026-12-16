-- Run only in the PostgreSQL CI database after Spring has applied its schema.
BEGIN;
DO $$
DECLARE
    collision_name text;
    sample_hash text := repeat('e',64);
BEGIN
    INSERT INTO users (email, phone_number, full_name, password, role, status, ekyc_status, provider, id_card_hash, created_at, updated_at)
    VALUES ('idx1@example.invalid','0908888101','one','unused','TENANT','ACTIVE','VERIFIED','LOCAL',sample_hash,NOW(),NOW()),
           ('idx2@example.invalid','0908888102','two','unused','TENANT','LOCKED','VERIFIED','LOCAL',sample_hash,NOW(),NOW()),
           ('idx3@example.invalid','0908888103','three','unused','TENANT','SOFT_DELETED','VERIFIED','LOCAL',sample_hash,NOW(),NOW()),
           ('idx4@example.invalid','0908888104','four','unused','TENANT','ACTIVE','PENDING','LOCAL',sample_hash,NOW(),NOW()),
           ('idx5@example.invalid','0908888105','five','unused','TENANT','ACTIVE','VERIFIED','LOCAL',NULL,NOW(),NOW());
    BEGIN
        UPDATE users SET ekyc_status='VERIFIED' WHERE email='idx4@example.invalid';
        RAISE EXCEPTION 'Duplicate active verified card accepted';
    EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS collision_name = CONSTRAINT_NAME;
        IF collision_name IS DISTINCT FROM 'uq_users_active_verified_id_card' THEN RAISE; END IF;
    END;
END $$;
ROLLBACK;
