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

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
    private static final List<String> ALLOWED_CONTENT_TYPES = Arrays.asList(
            "image/jpeg", "image/png", "image/webp", "image/gif"
    );

    @Autowired
    private Cloudinary cloudinary;

    @Override
    public String uploadImage(MultipartFile file) throws IOException {
        // Kiểm tra file rỗng
        if (file.isEmpty()) {
            throw new IllegalArgumentException("Tệp tin không được để trống");
        }

        // Kiểm tra kích thước file (tối đa 5MB)
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException("Kích thước tệp tin vượt quá giới hạn cho phép (tối đa 5MB)");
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
    public void deleteImage(String publicId) throws IOException {
        cloudinary.uploader().destroy(publicId, ObjectUtils.emptyMap());
    }
}

