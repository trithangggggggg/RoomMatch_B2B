package ra.demo.service.impl.common;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import ra.demo.service.common.UploadService;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

@Service
public class UploadServiceImpl implements UploadService {

    private static final long MAX_IMAGE_FILE_SIZE = 10L * 1024 * 1024; // 10MB
    private static final long MAX_VIDEO_FILE_SIZE = 50L * 1024 * 1024; // 50MB
    private static final List<String> ALLOWED_CONTENT_TYPES = Arrays.asList(
            "image/jpeg", "image/png", "image/webp", "image/gif"
    );

    @Autowired
    private Cloudinary cloudinary;

    @Override
    public String uploadImage(MultipartFile file) throws IOException {
        ra.demo.util.FileValidationUtils.validateImageFile(file);

        // Kiểm tra kích thước file (tối đa 10MB)
        if (file.getSize() > MAX_IMAGE_FILE_SIZE) {
            throw new IllegalArgumentException("Kích thước tệp tin vượt quá giới hạn cho phép (tối đa 10MB)");
        }

        // Kiểm tra MIME type
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException(
                    "Định dạng tệp tin không được hỗ trợ. Chỉ chấp nhận: JPEG, PNG, WebP, GIF"
            );
        }

        Map uploadResult = cloudinary.uploader().upload(file.getBytes(), ObjectUtils.emptyMap());
        String url = uploadResult.get("secure_url") != null
                ? uploadResult.get("secure_url").toString()
                : uploadResult.get("url").toString();

        if (url.startsWith("http://")) {
            url = url.replace("http://", "https://");
        }
        return url;
    }

    @Override
    public String uploadRoomVideo(MultipartFile file) throws IOException {
        if (file.isEmpty() || file.getSize() > MAX_VIDEO_FILE_SIZE) {
            throw new IllegalArgumentException("Video phải có dung lượng từ 1 byte đến 50 MB.");
        }
        byte[] data = file.getBytes();
        boolean mp4 = "video/mp4".equals(file.getContentType()) && data.length >= 12
                && data[4] == 'f' && data[5] == 't' && data[6] == 'y' && data[7] == 'p';
        boolean webm = "video/webm".equals(file.getContentType()) && data.length >= 4
                && data[0] == 0x1a && data[1] == 0x45 && (data[2] & 0xff) == 0xdf && (data[3] & 0xff) == 0xa3;
        if (!mp4 && !webm) {
            throw new IllegalArgumentException("Vui lòng chọn video MP4 hoặc WebM hợp lệ.");
        }
        Map result = cloudinary.uploader().upload(data, ObjectUtils.asMap("resource_type", "video"));
        String url = result.get("secure_url").toString();
        return url.startsWith("http://") ? url.replace("http://", "https://") : url;
    }

    @Override
    public void deleteImage(String publicId) throws IOException {
        cloudinary.uploader().destroy(publicId, ObjectUtils.emptyMap());
    }
}
