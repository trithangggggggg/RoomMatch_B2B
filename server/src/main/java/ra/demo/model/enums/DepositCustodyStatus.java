package ra.demo.model.enums;

public enum DepositCustodyStatus {
    NOT_HELD,
    HELD_BY_PLATFORM,
    SETTLEMENT_PROPOSED,
    DISPUTED,
    READY_TO_RELEASE,
    RELEASED;

    public boolean isHeld() {
        return this == HELD_BY_PLATFORM || this == SETTLEMENT_PROPOSED
                || this == DISPUTED || this == READY_TO_RELEASE;
    }
}
