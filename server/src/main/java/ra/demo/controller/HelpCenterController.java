package ra.demo.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import ra.demo.exception.CustomException;
import ra.demo.model.entity.HelpPublication;
import ra.demo.repository.HelpPublicationRepository;
import ra.demo.service.common.AuditLogService;
import tools.jackson.databind.ObjectMapper;

import java.util.*;

@RestController
@RequiredArgsConstructor
public class HelpCenterController {
    private final HelpPublicationRepository publications;
    private final ObjectMapper mapper;
    private final AuditLogService audit;

    public record Chapter(String id, String title, String summary, List<List<String>> clauses) {}
    public record Content(Long version, List<Chapter> chapters, List<List<String>> questions) {}
    private static final Set<String> AUDIENCES = Set.of("TENANT", "LANDLORD", "ADMIN", "ALL");

    @GetMapping("/api/help-center")
    @PreAuthorize("isAuthenticated()")
    public Content read(Authentication actor) {
        var row = publications.findById(1L).orElse(null);
        if (row == null) return new Content(null, null, null);
        var data = mapper.readValue(row.getContent(), Content.class);
        boolean admin = actor.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        var visible = data.questions().stream().filter(q -> admin || !"ADMIN".equals(q.get(1))).toList();
        return new Content(row.getVersion(), data.chapters(), visible);
    }

    @PutMapping("/api/admin/help-center")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public Content publish(@RequestBody Content data, Authentication actor) {
        validate(data);
        var row = publications.findById(1L).orElseGet(HelpPublication::new);
        if (!Objects.equals(row.getVersion(), data.version())) throw conflict();
        String json = mapper.writeValueAsString(data);
        if (json.length() > 500000) throw new CustomException("Nội dung vượt quá 500.000 ký tự.", 400);
        row.setContent(json);
        try {
            row = publications.saveAndFlush(row);
        } catch (OptimisticLockingFailureException | DataIntegrityViolationException ex) {
            throw conflict();
        }
        audit.record(actor.getName(), "PUBLISH_HELP", "HelpPublication", 1L, "Published revision " + row.getVersion());
        return new Content(row.getVersion(), data.chapters(), data.questions());
    }

    private static CustomException conflict() {
        return new CustomException("Đã có bản cập nhật mới. Tải lại trang trước khi chỉnh sửa tiếp.", 409);
    }

    private static boolean text(String value, int length) {
        return value != null && !value.isBlank() && value.length() <= length;
    }

    private static void validate(Content data) {
        if (data.chapters() == null || data.chapters().isEmpty() || data.chapters().size() > 100
                || data.questions() == null || data.questions().size() > 500)
            throw new CustomException("Cần từ 1 đến 100 chương và tối đa 500 câu hỏi.", 400);
        Set<String> ids = new HashSet<>();
        for (var c : data.chapters()) {
            if (c == null || !text(c.id(), 80) || !c.id().matches("[a-z0-9-]+") || "all".equals(c.id())
                    || !ids.add(c.id()) || !text(c.title(), 180) || !text(c.summary(), 1000)
                    || c.clauses() == null || c.clauses().isEmpty() || c.clauses().size() > 50)
                throw new CustomException("Kiểm tra mã chương, tiêu đề, tóm tắt và số điều khoản.", 400);
            for (var clause : c.clauses()) {
                if (clause == null || clause.size() != 2 || !text(clause.get(0), 180) || !text(clause.get(1), 6000))
                    throw new CustomException("Mỗi điều khoản cần tiêu đề và nội dung.", 400);
            }
        }
        if (!ids.containsAll(Set.of("pham-vi", "lich-hen")))
            throw new CustomException("Cần giữ chương phạm vi và lịch hẹn để các liên kết hoạt động.", 400);
        Set<String> titles = new HashSet<>();
        for (var q : data.questions()) {
            if (q == null || q.size() != 4 || !ids.contains(q.get(0)) || q.get(1) == null || !AUDIENCES.contains(q.get(1))
                    || !text(q.get(2), 300) || !text(q.get(3), 6000))
                throw new CustomException("Kiểm tra chủ đề, đối tượng, câu hỏi và câu trả lời.", 400);
            if (!titles.add(q.get(2).strip().toLowerCase(Locale.ROOT)))
                throw new CustomException("Câu hỏi đã tồn tại.", 400);
        }
    }
}
