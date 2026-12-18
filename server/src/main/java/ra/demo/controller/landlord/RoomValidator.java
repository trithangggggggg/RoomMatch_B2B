package ra.demo.controller.landlord;

import java.math.BigDecimal;
import java.util.Arrays;
import org.springframework.stereotype.Component;
import org.springframework.validation.Errors;
import org.springframework.validation.Validator;
import ra.demo.model.dto.request.RoomRequest;
import ra.demo.model.enums.RoomType;
import ra.demo.repository.AmenityRepository;
import ra.demo.util.ContactLeakageFilter;

@Component
public record RoomValidator(AmenityRepository amenities) implements Validator {
    @Override public boolean supports(Class<?> type) {
        return RoomRequest.class.isAssignableFrom(type);
    }

    @Override public void validate(Object target, Errors errors) {
        RoomRequest room = (RoomRequest) target;
        for (String field : new String[]{"roomName", "address", "description"}) {
            if (ContactLeakageFilter.containsContact((String) errors.getFieldValue(field)))
                errors.rejectValue(field, "contact", "Vui lòng bỏ số điện thoại, liên kết hoặc lời mời liên hệ ngoài sàn.");
        }
        if (room.getRoomType() != null && Arrays.stream(RoomType.values()).noneMatch(t -> t.name().equals(room.getRoomType())))
            errors.rejectValue("roomType", "type", "Chọn loại phòng trong danh sách.");
        var ids = room.getAmenityIds();
        if (ids != null && !ids.isEmpty() && (ids.stream().anyMatch(id -> id == null || id <= 0)
                || amenities.findAllById(ids).size() != ids.size()))
            errors.rejectValue("amenityIds", "amenity", "Có tiện ích không còn tồn tại. Vui lòng chọn lại.");
        Double lat = room.getLatitude(), lon = room.getLongitude();
        if ((lat == null) != (lon == null) || (lat != null && (!Double.isFinite(lat) || !Double.isFinite(lon)
                || Math.abs(lat) > 90 || Math.abs(lon) > 180)))
            errors.rejectValue("latitude", "coordinates", "Vị trí chưa chính xác. Hãy ghim lại trên bản đồ.");
        integer(errors, "maxCapacity", room.getMaxCapacity(), true);
        integer(errors, "floorNumber", room.getFloorNumber(), false);
        number(errors, "area", "Diện tích", room.getArea());
        number(errors, "price", "Giá thuê", room.getPrice());
        number(errors, "depositAmount", "Tiền cọc", room.getDepositAmount());
        number(errors, "electricityPrice", "Tiền điện", room.getElectricityPrice());
        number(errors, "waterPrice", "Tiền nước", room.getWaterPrice());
        number(errors, "internetPrice", "Tiền mạng", room.getInternetPrice());
        number(errors, "cleaningFee", "Phí vệ sinh", room.getCleaningFee());
        number(errors, "parkingFee", "Phí gửi xe", room.getParkingFee());
    }

    private void integer(Errors errors, String field, BigDecimal value, boolean positive) {
        if (value == null) return;
        try {
            int number = value.intValueExact();
            if (!positive || number > 0) return;
        } catch (ArithmeticException invalid) {
            // Fractional or outside the database integer range.
        }
        errors.rejectValue(field, "integer", positive ? "Sức chứa phải là số nguyên từ 1 người." : "Tầng phải là số nguyên hợp lệ.");
    }

    private void number(Errors errors, String field, String label, Double value) {
        if (value != null && (!Double.isFinite(value) || value < 0))
            errors.rejectValue(field, "number", label + " phải là số hữu hạn không âm.");
    }
}
