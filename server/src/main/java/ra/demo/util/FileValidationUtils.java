package ra.demo.util;

import org.springframework.web.multipart.MultipartFile;
import ra.demo.exception.CustomException;

import java.util.Set;

public class FileValidationUtils {

    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/pjpeg", "image/png", "image/x-png",
            "image/webp", "image/gif", "image/heic", "image/heif",
            "image/heic-sequence", "image/heif-sequence", "image/bmp", "image/x-ms-bmp"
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

        if (!hasValidImageMagicBytes(file)) {
            throw new CustomException("Nội dung tệp tin không đúng định dạng ảnh hợp lệ.");
        }
    }

    private static boolean hasValidImageMagicBytes(MultipartFile file) {
        try (var is = file.getInputStream()) {
            byte[] header = new byte[12];
            int read = is.read(header, 0, 12);
            if (read < 4) return false;

            // JPEG: FF D8 FF
            if ((header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8 && (header[2] & 0xFF) == 0xFF) {
                return true;
            }
            // PNG: 89 50 4E 47
            if ((header[0] & 0xFF) == 0x89 && (header[1] & 0xFF) == 0x50 && (header[2] & 0xFF) == 0x4E && (header[3] & 0xFF) == 0x47) {
                return true;
            }
            // GIF: 47 49 46 38 ('GIF8')
            if (header[0] == 'G' && header[1] == 'I' && header[2] == 'F' && header[3] == '8') {
                return true;
            }
            // BMP: 42 4D ('BM')
            if (header[0] == 'B' && header[1] == 'M') {
                return true;
            }
            // WebP: 'RIFF'....'WEBP'
            if (read >= 12 && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                    && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P') {
                return true;
            }
            // HEIC / HEIF: 'ftyp' at offset 4
            if (read >= 12 && header[4] == 'f' && header[5] == 't' && header[6] == 'y' && header[7] == 'p') {
                return true;
            }
            return false;
        } catch (Exception e) {
            return false;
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
