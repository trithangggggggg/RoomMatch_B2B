package ra.demo;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.controller.common.CommonRoomController;
import ra.demo.model.entity.*;
import ra.demo.model.enums.*;

import java.time.LocalDate;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class RoomSearchTests {
    @Autowired EntityManager em;
    @Autowired CommonRoomController controller;

    private User user(String phone, UserRole role, EkycStatus status) {
        User user = User.builder().fullName("Search test").email(phone + "@example.com")
                .phoneNumber(phone).role(role).password("unused").status(UserStatus.ACTIVE).ekycStatus(status).build();
        em.persist(user);
        return user;
    }

    private Room room(User owner, User tenant, Amenity amenity, Integer capacity, Integer floor, int... ratings) {
        Room room = Room.builder().roomName("Filter fixture").address("Cầu Giấy").landlord(owner)
                .status(RoomStatus.DISPLAYING).roomType(RoomType.STUDIO).area(25.0).price(3000000.0)
                .latitude(21.03).longitude(105.85).maxCapacity(capacity).floorNumber(floor).build();
        if (amenity != null) room.getAmenities().add(amenity);
        em.persist(room);
        for (int rating : ratings) {
            Contract contract = Contract.builder().room(room).landlord(owner).tenant(tenant)
                    .startDate(LocalDate.of(2025, 1, 1)).endDate(LocalDate.of(2025, 12, 31))
                    .monthlyRent(room.getPrice()).depositAmount(0.0).status(ContractStatus.EXPIRED).build();
            em.persist(contract);
            em.persist(Review.builder().room(room).tenant(tenant).contract(contract).rating(rating).build());
        }
        return room;
    }

    @Test
    void filtersApplyToSimpleAmenityAndRadiusSearches() {
        User owner = user("0910000001", UserRole.LANDLORD, EkycStatus.VERIFIED);
        User other = user("0910000002", UserRole.LANDLORD, EkycStatus.UNVERIFIED);
        User tenant = user("0910000003", UserRole.TENANT, EkycStatus.UNVERIFIED);
        Amenity wifi = Amenity.builder().amenityName("Filter test Wi-Fi").build();
        em.persist(wifi);
        Room match = room(owner, tenant, wifi, 3, 2, 4, 5);
        room(other, tenant, wifi, 3, 2, 5);
        room(owner, tenant, wifi, 2, 2, 5);
        room(owner, tenant, wifi, 3, 1, 5);
        room(owner, tenant, wifi, 3, 4, 5);
        room(owner, tenant, wifi, 3, 2, 3, 5);
        room(owner, tenant, wifi, 3, 2);
        room(owner, tenant, wifi, null, null, 5);
        room(owner, tenant, null, 3, 3, 5).setLatitude(10.8);
        em.flush();

        var simple = controller.searchRooms(null, RoomType.STUDIO, null, null, null, null,
                3, true, 2, 3, 4.5, null, null, null, null, 0, 10, "price", "ASC");
        assertThat(page(simple).getTotalElements()).isEqualTo(2);
        for (boolean withAmenities : new boolean[]{true, false}) {
            var result = controller.searchRooms("cầu giấy", RoomType.STUDIO, null, null, null, null,
                    3, true, 2, 3, 4.5, withAmenities ? Set.of(wifi.getId()) : null,
                    21.0285, 105.8542, 5.0, 0, 1, "area", "DESC");
            assertThat(page(result).getTotalElements()).isEqualTo(1);
            assertThat(page(result).getContent()).extracting("id").containsExactly(match.getId());
        }
        var unfiltered = controller.searchRooms("Filter fixture", null, null, null, null, null,
                0, null, null, null, -1.0, Set.of(wifi.getId()), null, null, null, 0, 10, "createdAt", "DESC");
        assertThat(page(unfiltered).getTotalElements()).isEqualTo(8);
    }

    private Page<?> page(ResponseEntity<?> response) {
        return (Page<?>) response.getBody();
    }
}
