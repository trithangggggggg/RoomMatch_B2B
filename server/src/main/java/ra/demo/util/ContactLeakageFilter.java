package ra.demo.util;

import ra.demo.exception.CustomException;

import java.text.Normalizer;
import java.util.regex.Pattern;

public final class ContactLeakageFilter {
    private static final String SEP = "[\\s.\\-()\\p{Cf}]*+";
    private static final String PHONE = "(?<!\\d)(?:0|\\+" + SEP + "8" + SEP + "4(?:" + SEP + "0)?)"
            + SEP + "[35789](?:" + SEP + "\\d){8}(?!\\d)";
    private static final String LINK = "(?:https?://)?(?:www\\.)?(?:zalo\\s*\\.\\s*me|fb\\s*\\.\\s*com)\\b(?:[/?#]\\S*)?";
    private static final String INVITATION = "\\b(?:nh[aắ]n\\s*zalo|g[oọ]i\\s*ri[eê]ng|k[yý]\\s*ngo[aà]i)\\b";
    private static final Pattern CONTACT = Pattern.compile(PHONE + "|" + LINK + "|" + INVITATION,
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CHARACTER_CLASS);

    private ContactLeakageFilter() {}

    public static boolean containsContact(String text) {
        return text != null && CONTACT.matcher(Normalizer.normalize(text, Normalizer.Form.NFKC)).find();
    }

    public static String mask(String text) {
        if (text == null) return null;
        var matcher = CONTACT.matcher(Normalizer.normalize(text, Normalizer.Form.NFKC));
        return matcher.find() ? matcher.replaceAll("***") : text;
    }

    public static void validateListing(String... fields) {
        for (String field : fields) {
            if (containsContact(field)) {
                throw new CustomException("Vui lòng bỏ số điện thoại, liên kết liên hệ và lời mời giao dịch ngoài sàn khỏi tin phòng.");
            }
        }
    }
}
