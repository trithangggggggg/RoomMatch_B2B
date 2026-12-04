package ra.demo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import ra.demo.model.entity.RoomImage;

@Repository
public interface RoomImageRepository extends JpaRepository<RoomImage, Long> {
}

