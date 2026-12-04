package ra.demo.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.entity.Amenity;
import ra.demo.model.entity.User;
import ra.demo.model.enums.UserRole;
import ra.demo.repository.AmenityRepository;
import ra.demo.repository.UserRepository;

import java.util.List;

@Service
public class AmenityService {

    @Autowired
    private AmenityRepository amenityRepository;

    @Autowired
    private UserRepository userRepository;

    public List<Amenity> getAllAmenities() {
        return amenityRepository.findAll();
    }

    @Transactional
    public Amenity createAmenity(String email, Amenity request) {
        verifyAdmin(email);

        if (amenityRepository.findByAmenityName(request.getAmenityName()).isPresent()) {
            throw new RuntimeException("Tên tiện nghi đã tồn tại trong hệ thống.");
        }

        Amenity amenity = Amenity.builder()
                .amenityName(request.getAmenityName())
                .amenityIcon(request.getAmenityIcon())
                .build();

        return amenityRepository.save(amenity);
    }

    @Transactional
    public Amenity updateAmenity(String email, Long id, Amenity request) {
        verifyAdmin(email);

        Amenity amenity = amenityRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tiện nghi"));

        amenityRepository.findByAmenityName(request.getAmenityName()).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new RuntimeException("Tên tiện nghi đã tồn tại trong hệ thống.");
            }
        });

        amenity.setAmenityName(request.getAmenityName());
        amenity.setAmenityIcon(request.getAmenityIcon());

        return amenityRepository.save(amenity);
    }

    @Transactional
    public void deleteAmenity(String email, Long id) {
        verifyAdmin(email);
        
        Amenity amenity = amenityRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tiện nghi"));

        amenityRepository.delete(amenity);
    }

    private void verifyAdmin(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng"));

        if (user.getRole() != UserRole.ADMIN) {
            throw new RuntimeException("Quyền truy cập bị từ chối");
        }
    }
}


