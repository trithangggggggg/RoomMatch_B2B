package ra.demo;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import ra.demo.exception.CustomException;
import ra.demo.util.ContactLeakageFilter;
import ra.demo.util.RoomPrivacy;

import static org.junit.jupiter.api.Assertions.*;

class ContactLeakageFilterTest {
    @ParameterizedTest
    @ValueSource(strings = {"0987654321", "03.12.345.678", "0 5 6 7 8 9 0 1 2 3", "078-999-1111",
            "+84 987.654.321", "+84 (0) 812 345 678", "ZALO.ME/example", "https://fb.com/name?q=1",
            "nhắn Zalo", "GỌI RIÊNG", "ký ngoài", "ky ngoai", "０９８７６５４３２１"})
    void masksContactAndRejectsListing(String input) {
        assertTrue(ContactLeakageFilter.containsContact(input));
        assertEquals("Xin *** nhé", ContactLeakageFilter.mask("Xin " + input + " nhé"));
        assertThrows(CustomException.class, () -> ContactLeakageFilter.validateListing(null, input));
    }

    @Test void keepsNonContactAndReplacesAllMatches() {
        String normal = "Giá 3.500.000 đ, cọc 50.000 đ, xem lúc 09:30 ngày 24/12/2026.";
        assertFalse(ContactLeakageFilter.containsContact(normal));
        assertEquals(normal, ContactLeakageFilter.mask(normal));
        assertNull(ContactLeakageFilter.mask(null));
        assertEquals("*** *** hoặc ***", ContactLeakageFilter.mask("nhắn zalo 090.123.4567 hoặc fb.com/abc"));
    }

    @Test void hidesAlleyAndUnitNumbers() {
        assertEquals("Hoàng Quốc Việt, Hà Nội",
                RoomPrivacy.approximateAddress("Số 25 ngõ 180 Hoàng Quốc Việt, Hà Nội"));
        assertEquals("Đường số 6, Thủ Đức", RoomPrivacy.approximateAddress("Đường số 6, Thủ Đức"));
        assertEquals("Tại ***", RoomPrivacy.publicText("Tại 235A đường Láng", "235A Đường Láng, Hà Nội"));
        assertEquals("Đường Láng, Phường 1, Quận 3", RoomPrivacy.approximateAddress(
                "Phòng 501, Số 12/7A Đường Láng, Phường 1, Quận 3"));
        assertFalse(RoomPrivacy.approximateAddress("Tầng 2 ngõ 77 phố A").contains("77"));
    }
}
