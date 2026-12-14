package ra.demo;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import ra.demo.repository.RoomRepository;
import ra.demo.repository.UserRepository;
import ra.demo.service.common.UploadService;
import ra.demo.service.landlord.LandlordRoomService;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = "app.seed.sample-data=true")
@ActiveProfiles("test")
@Transactional
class RoomMediaTests {
    @Autowired LandlordRoomService rooms;
    @Autowired RoomRepository listings;
    @Autowired UserRepository users;
    @MockitoBean UploadService storage;

    @Test
    void addingVideoPreservesPhotoCoverAndOlderPhotos() throws Exception {
        var owner = users.findByEmail("chutro.hanoi@gmail.com").orElseThrow();
        var room = listings.findAllByLandlord(owner).getFirst();
        int originalCount = room.getImages().size();
        var photo = new MockMultipartFile("file", "room.jpg", "image/jpeg", new byte[]{1});
        var video = new MockMultipartFile("file", "tour.mp4", "video/mp4", new byte[]{1});
        String photoUrl = "https://example.test/image/upload/room.jpg";
        String videoUrl = "https://example.test/video/upload/tour.mp4";
        when(storage.uploadImage(photo)).thenReturn(photoUrl);
        when(storage.uploadRoomVideo(video)).thenReturn(videoUrl);

        rooms.addRoomMedia(owner.getEmail(), room.getId(), photo, true);
        var gallery = rooms.addRoomMedia(owner.getEmail(), room.getId(), video, true).getImages();

        assertEquals(originalCount + 2, gallery.size());
        assertTrue(gallery.stream().anyMatch(item -> photoUrl.equals(item.getImageUrl()) && item.getIsCover()));
        assertTrue(gallery.stream().anyMatch(item -> videoUrl.equals(item.getImageUrl()) && !item.getIsCover()));
    }
}
