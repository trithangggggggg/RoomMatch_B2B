package ra.demo.service.tenant;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.model.dto.response.RoomResponse;
import ra.demo.model.entity.Room;
import ra.demo.model.entity.User;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class FavoriteService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private ra.demo.service.common.CommonRoomService roomService;

    @Transactional
    public void addFavorite(String email, Long roomId) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new RuntimeException("Room not found"));

        user.getFavoriteRooms().add(room);
        userRepository.save(user);
    }

    @Transactional
    public void removeFavorite(String email, Long roomId) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new RuntimeException("Room not found"));

        user.getFavoriteRooms().remove(room);
        userRepository.save(user);
    }

    public List<RoomResponse> getFavorites(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        return user.getFavoriteRooms().stream()
                .map(roomService::mapToRoomResponse)
                .collect(Collectors.toList());
    }
}

