package ra.demo.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ra.demo.model.dto.response.ApiResponse;
import ra.demo.model.entity.Amenity;
import ra.demo.service.AmenityService;

import java.util.List;

@RestController
@RequestMapping("/api/amenities")
public class AmenityController {

    @Autowired
    private AmenityService amenityService;

    @GetMapping
    public ResponseEntity<?> getAllAmenities() {
        try {
            List<Amenity> list = amenityService.getAllAmenities();
            return ResponseEntity.ok().header("Cache-Control", "public, max-age=300").body(list);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new ApiResponse(false, e.getMessage()));
        }
    }
}

