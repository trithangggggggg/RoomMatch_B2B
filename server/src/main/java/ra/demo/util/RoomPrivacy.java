package ra.demo.util;

import java.util.ArrayList;
import java.util.regex.Pattern;

public final class RoomPrivacy {
    private RoomPrivacy() {}

    private static final Pattern NUMBERED_AREA = Pattern.compile(
            "(?iu)(?:phường|xã|quận|huyện|p\\.|q\\.|đường số)\\s*\\d{1,3}\\p{L}?");
    private static final Pattern HOUSE = Pattern.compile(
            "(?iu)^(?:(?:(?:số(?: nhà)?|nhà|hẻm|ngõ|ngách|kiệt)\\s*)?\\d[\\p{L}\\d./-]*\\s+)+");

    // Addresses are free text. Drop ambiguous numbered parts instead of returning a unit or alley.
    public static String approximateAddress(String address) {
        var parts = new ArrayList<String>();
        for (String part : ContactLeakageFilter.mask(address).split("[,;\\n]")) {
            String value = part.strip();
            if (!NUMBERED_AREA.matcher(value).matches()) {
                value = HOUSE.matcher(value).replaceFirst("");
                if (value.matches(".*\\d.*") || value.matches("(?iu)^(hẻm|ngõ|ngách|kiệt|căn hộ|phòng|tầng|nhà)\\b.*")) continue;
            }
            if (!value.isBlank()) parts.add(value);
        }
        return parts.isEmpty() ? "Khu vực gần vị trí trên bản đồ" : String.join(", ", parts);
    }

    public static String publicText(String text, String address) {
        if (text == null) return null;
        // Some older listings repeat the first address segment verbatim in their title or description.
        String first = address.split("[,;\\n]", 2)[0].strip();
        if (first.length() >= 4 && first.matches(".*\\d.*") && !NUMBERED_AREA.matcher(first).matches()) {
            text = Pattern.compile(Pattern.quote(first), Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE)
                    .matcher(text).replaceAll("***");
        }
        return ContactLeakageFilter.mask(text);
    }

    // Centre of a 0.01° cell. The entire cell fits inside an 800 m radius in Vietnam.
    public static Double approximateCoordinate(Double coordinate) {
        return coordinate == null ? null : (Math.floor(coordinate * 100) + 0.5) / 100;
    }
}
