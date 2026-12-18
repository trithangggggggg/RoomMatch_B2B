package ra.demo.service;

import java.util.Set;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.validation.BeanPropertyBindingResult;
import ra.demo.controller.landlord.RoomValidator;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.repository.AmenityRepository;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class RoomValidationTest {
    @Test void validatesAllFieldsTogether() {
        RoomRequest room = new RoomRequest();
        room.setRoomName("  Nhà trọ  ");
        assertEquals("Nhà trọ", room.getRoomName());
        room.setLatitude(21d);
        room.setElectricityPrice(-1d);
        room.setPrice(Double.POSITIVE_INFINITY);
        room.setFloorNumber(new BigDecimal("2.5"));
        room.setMaxCapacity(BigDecimal.ZERO);
        room.setAmenityIds(Set.of(999L));
        room.setRoomType("unknown");
        room.setDescription("Gọi 0987654321");
        room.setDepositAmount(0d);
        var errors = new BeanPropertyBindingResult(room, "room");
        new RoomValidator(mock(AmenityRepository.class)).validate(room, errors);
        for (var field : Set.of("latitude", "price", "electricityPrice", "floorNumber", "maxCapacity",
                "roomType", "amenityIds", "description")) assertTrue(errors.hasFieldErrors(field), field);
        assertFalse(errors.hasFieldErrors("depositAmount"));
    }
}
