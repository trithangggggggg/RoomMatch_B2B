package ra.demo;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import ra.demo.controller.AmenityController;
import ra.demo.service.AmenityService;

import java.util.List;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AmenityCacheTests {
    @Test
    void onlySuccessfulListingsArePubliclyCacheable() throws Exception {
        var service = mock(AmenityService.class);
        when(service.getAllAmenities()).thenReturn(List.of()).thenThrow(new IllegalStateException("Unavailable"));
        var controller = new AmenityController();
        ReflectionTestUtils.setField(controller, "amenityService", service);
        var mvc = MockMvcBuilders.standaloneSetup(controller).build();

        mvc.perform(get("/api/amenities"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "public, max-age=300"));
        mvc.perform(get("/api/amenities"))
                .andExpect(status().isBadRequest())
                .andExpect(header().doesNotExist("Cache-Control"));
    }
}
