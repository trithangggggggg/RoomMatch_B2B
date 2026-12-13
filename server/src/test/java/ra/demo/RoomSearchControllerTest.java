package ra.demo;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import ra.demo.controller.common.CommonRoomController;
import ra.demo.service.common.CommonRoomService;

import java.util.Set;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RoomSearchControllerTest {
    @Test
    void bindsOptionalFiltersAndKeepsStableSorting() throws Exception {
        var controller = new CommonRoomController();
        var service = mock(CommonRoomService.class);
        ReflectionTestUtils.setField(controller, "commonRoomService", service);
        var mvc = MockMvcBuilders.standaloneSetup(controller).build();
        var page = PageRequest.of(0, 9, Sort.by("price").ascending().and(Sort.by("id").descending()));

        mvc.perform(get("/api/rooms")
                        .param("minCapacity", "3").param("verifiedOnly", "true")
                        .param("floorMin", "2").param("floorMax", "5").param("minRating", "4.5")
                        .param("amenityIds", "1,2").param("size", "9")
                        .param("sortBy", "price").param("direction", "ASC"))
                .andExpect(status().isOk());

        verify(service).searchRooms(null, null, null, null, null, null,
                3, true, 2, 5, 4.5, Set.of(1L, 2L), null, null, null, page);
    }
}
