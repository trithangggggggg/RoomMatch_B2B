package ra.demo.service.common;

import ra.demo.exception.CustomException;
import ra.demo.model.dto.request.ContractRequest;
import ra.demo.model.entity.Contract;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.*;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

public final class ContractDocument {
    private ContractDocument() {}
    private static final Set<String> STYLES = Set.of("classic", "modern", "minimal");
    private static final Pattern POINT = Pattern.compile("[0-9]{1,3},[0-9]{1,3}");

    public static void prepare(Contract contract, ContractRequest input) {
        if (input.getDocumentStyle() == null && input.getDocumentPages() == null && input.getLandlordInk() == null
                && input.getCustomTerms() == null && input.getDocumentTitle() == null) return; // Legacy client
        if (input.getDocumentStyle() == null || !STYLES.contains(input.getDocumentStyle()))
            throw new CustomException("Mẫu hợp đồng không hợp lệ.");
        String title = Objects.toString(input.getDocumentTitle(), "").strip();
        String terms = Objects.toString(input.getCustomTerms(), "").strip();
        if (title.isBlank() || title.length() > 120 || terms.length() > 12000)
            throw new CustomException("Tiêu đề cần 1–120 ký tự. Điều khoản tối đa 12.000 ký tự.");
        validateInk(input.getLandlordInk());
        List<String> pages = input.getDocumentPages() == null ? List.of() : input.getDocumentPages();
        if (pages.size() > 8 || pages.stream().anyMatch(Objects::isNull)
                || pages.stream().mapToLong(String::length).sum() > 7_000_000)
            throw new CustomException("Tài liệu tối đa 8 trang và 5 MB.");
        contract.setDocumentPages(pages.stream().map(ContractDocument::cleanPage)
                .collect(java.util.stream.Collectors.toCollection(ArrayList::new)));
        contract.setDocumentStyle(input.getDocumentStyle());
        contract.setDocumentTitle(title);
        contract.setCustomTerms(terms);
        contract.setLandlordInk(input.getLandlordInk());
        contract.setLandlordSignedAt(Instant.now());
        contract.setSignedLandlordName(contract.getLandlord().getFullName());
        contract.setSignedTenantName(contract.getTenant().getFullName());
        contract.setSignedTenantPhone(contract.getTenant().getPhoneNumber());
        contract.setSignedLandlordPhone(contract.getLandlord().getPhoneNumber());
        contract.setSignedRoomAddress(contract.getRoom().getAddress());
    }

    public static void sign(Contract contract, String ink) {
        if (contract.getDocumentStyle() == null) return;
        validateInk(ink);
        contract.setTenantInk(ink);
        contract.setTenantSignedAt(Instant.now());
    }

    // Store coordinates, never markup, file URLs or executable SVG.
    static void validateInk(String ink) {
        if (ink == null || ink.length() > 32000 || ink.isBlank()) throw invalidInk();
        int count = 0, minX = 600, maxX = 0, minY = 200, maxY = 0;
        for (String stroke : ink.split(";", -1)) {
            String[] points = stroke.split(" ", -1);
            if (points.length < 2) throw invalidInk();
            for (String point : points) {
                if (!POINT.matcher(point).matches()) throw invalidInk();
                int comma = point.indexOf(',');
                int x = Integer.parseInt(point.substring(0, comma)), y = Integer.parseInt(point.substring(comma + 1));
                if (x > 600 || y > 200) throw invalidInk();
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
                minY = Math.min(minY, y);
                maxY = Math.max(maxY, y);
                count++;
            }
        }
        if (count < 5 || maxX - minX < 12 || maxY - minY < 5) throw invalidInk();
    }

    private static CustomException invalidInk() {
        return new CustomException("Hãy ký rõ trong khung và thử lại.");
    }

    private static String cleanPage(String value) {
        if (value.length() > 2_000_000) throw new CustomException("Trang ảnh quá lớn.");
        var reader = ImageIO.getImageReadersByFormatName("JPEG").next();
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(Base64.getDecoder().decode(value)))) {
            reader.setInput(input, true, true);
            int w = reader.getWidth(0), h = reader.getHeight(0);
            if (w < 100 || h < 100 || w > 1800 || h > 1800) throw new IOException();
            var output = new ByteArrayOutputStream();
            if (!ImageIO.write(reader.read(0), "jpeg", output)) throw new IOException();
            return Base64.getEncoder().encodeToString(output.toByteArray());
        } catch (IOException | RuntimeException invalid) {
            throw new CustomException("Trang hợp đồng không hợp lệ. Vui lòng chọn lại PDF.");
        } finally {
            reader.dispose();
        }
    }
}
