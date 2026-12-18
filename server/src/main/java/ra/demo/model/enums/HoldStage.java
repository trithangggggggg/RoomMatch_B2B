package ra.demo.model.enums;

// Null on pre-migration appointments, which retain their original payment terms.
public enum HoldStage {
    VIEWING, INTERESTED, PAYMENT_DUE, VERIFYING, SIGNING, REVIEW, CREDITED
}
