package ra.demo.service.common;

import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;

public interface UploadService {
    String uploadImage(MultipartFile file) throws IOException;
    String uploadRoomVideo(MultipartFile file) throws IOException;
    void deleteImage(String publicId) throws IOException;
}
