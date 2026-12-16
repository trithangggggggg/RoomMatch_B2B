package ra.demo.service.common;

import com.cloudinary.Cloudinary;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import ra.demo.exception.CustomException;
import ra.demo.util.FileValidationUtils;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class LeakageEvidenceService {
    private static final String TYPE = "authenticated";
    private final Cloudinary cloudinary;
    private final ObjectMapper json;

    record Reference(String publicId, String format, boolean appeal) {}
    public record SignedImage(String url, boolean appeal, Instant expiresAt) {}

    private List<Reference> references(String stored) {
        return stored == null ? List.of() : Arrays.asList(json.readValue(stored, Reference[].class));
    }

    int count(String stored) {
        return references(stored).size();
    }

    // Only accept files. IDs and delivery type are assigned here, never taken from the caller.
    String append(String stored, List<MultipartFile> images, boolean appeal) {
        if (images == null || images.isEmpty()) return stored;
        var refs = new ArrayList<>(references(stored));
        if (images.size() + refs.stream().filter(ref -> ref.appeal() == appeal).count() > 3) {
            throw new CustomException("Mỗi bên được gửi tối đa 3 ảnh chứng cứ.");
        }
        images.forEach(FileValidationUtils::validateImageFile);
        var uploaded = new ArrayList<String>();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) uploaded.forEach(LeakageEvidenceService.this::remove);
            }
        });
        for (MultipartFile image : images) {
            try {
                String id = "roommatch/leakage/" + UUID.randomUUID();
                Map<?, ?> result = cloudinary.uploader().upload(image.getBytes(), Map.of(
                        "public_id", id, "resource_type", "image", "type", TYPE, "overwrite", false));
                String publicId = (String) result.get("public_id");
                String format = (String) result.get("format");
                if (publicId == null) throw new IllegalStateException();
                uploaded.add(publicId);
                if (format == null || !TYPE.equals(result.get("type"))) throw new IllegalStateException();
                refs.add(new Reference(publicId, format, appeal));
            } catch (Exception e) {
                throw new CustomException("Không tải được ảnh chứng cứ. Vui lòng thử lại.", 502);
            }
        }
        return json.writeValueAsString(refs);
    }

    private void remove(String id) {
        try {
            cloudinary.uploader().destroy(id, Map.of("resource_type", "image", "type", TYPE));
        } catch (Exception e) {
            log.warn("Could not remove rolled-back evidence {}", id);
        }
    }

    List<SignedImage> sign(String stored) {
        Instant expiresAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(15, ChronoUnit.MINUTES);
        return references(stored).stream().map(ref -> {
            try {
                String url = cloudinary.privateDownload(ref.publicId(), ref.format(),
                        Map.of("type", TYPE, "expires_at", expiresAt.getEpochSecond()));
                return new SignedImage(url, ref.appeal(), expiresAt);
            } catch (Exception e) {
                throw new CustomException("Không thể tạo liên kết xem ảnh chứng cứ.", 502);
            }
        }).toList();
    }
}
