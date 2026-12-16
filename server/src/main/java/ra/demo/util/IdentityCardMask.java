package ra.demo.util;

public final class IdentityCardMask {
    private IdentityCardMask() {}

    /** Keep only the last four digits of a CMND or CCCD. Fail closed for malformed legacy values. */
    public static String forDisplay(String number) {
        if (number == null || number.isBlank()) return null;
        String digits = number.replaceAll("[\\s.\\-]", "");
        if (!digits.matches("[0-9]{9}([0-9]{3})?")) return "********";
        int hidden = digits.length() - 4;
        return "*".repeat(hidden) + digits.substring(hidden);
    }
}
