package ra.demo.util;

import org.springframework.web.multipart.MultipartFile;
import ra.demo.exception.CustomException;

import java.util.Set;

public class FileValidationUtils {

    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/pjpeg", "image/png", "image/x-png",
            "image/webp", "image/gif", "image/heic", "image/heif",
            "image/heic-sequence", "image/heif-sequence", "image/bmp", "image/x-ms-bmp",
            "application/octet-stream"
    );

    private static final Set<String> ALLOWED_IMAGE_EXTENSIONS = Set.of(
            "jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "bmp"
    );

    private static final long MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

    /**
     * Validate that the uploaded file is an image with allowed content type or extension.
     */
    public static void validateImageFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new CustomException("Vui lòng chọn file ảnh.");
        }

        String contentType = file.getContentType();
        String originalFilename = file.getOriginalFilename();

        boolean isValidType = false;

        if (contentType != null) {
            String cleanContentType = contentType.toLowerCase().split(";")[0].trim();
            if (ALLOWED_IMAGE_TYPES.contains(cleanContentType)) {
                isValidType = true;
            }
        }

        // Nếu MIME type trả về application/octet-stream hoặc chưa khớp, kiểm tra đuôi mở rộng của file (extension)
        if (!isValidType || (contentType != null && contentType.toLowerCase().contains("application/octet-stream"))) {
            if (originalFilename != null && originalFilename.contains(".")) {
                String extension = originalFilename.substring(originalFilename.lastIndexOf(".") + 1).toLowerCase();
                if (ALLOWED_IMAGE_EXTENSIONS.contains(extension)) {
                    isValidType = true;
                }
            }
        }

        if (!isValidType) {
            throw new CustomException("Loại file không hợp lệ. Chỉ chấp nhận các định dạng ảnh: JPEG, PNG, WebP, GIF, HEIC, HEIF, BMP.");
        }

        if (file.getSize() > MAX_IMAGE_SIZE) {
            throw new CustomException("File vượt quá kích thước cho phép (tối đa 10MB).");
        }
    }

    /**
     * Validate pagination size to prevent abuse.
     */
    public static int clampPageSize(int size, int maxSize) {
        if (size <= 0) return 10; // default
        return Math.min(size, maxSize);
    }

    public static int clampPageSize(int size) {
        return clampPageSize(size, 100);
    }
}
