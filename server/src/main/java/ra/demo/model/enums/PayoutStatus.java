package ra.demo.model.enums;

public enum PayoutStatus {
    NOT_APPLICABLE, PENDING, WAITING_CHECKIN, READY_FOR_DISBURSEMENT, DISPUTED,
    DISBURSED, REFUNDED, PARTIALLY_REFUNDED;

    public boolean held() {
        return this == WAITING_CHECKIN || this == READY_FOR_DISBURSEMENT || this == DISPUTED;
    }

    public boolean paidToLandlord() {
        return this == DISBURSED || this == PARTIALLY_REFUNDED;
    }
}
