package ra.demo.model.enums;

public enum ReputationEvent {
    ESCROW_DISBURSED(5), FIVE_STAR(2), CANCELLED_VIEWING(-5), VERIFIED_MISMATCH(-10),
    OFF_PLATFORM(-30), EARLY_TERMINATION(-10), MONTHLY_RECOVERY(2);

    public final int points;
    ReputationEvent(int points) { this.points = points; }
}
