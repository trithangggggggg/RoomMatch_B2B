package ra.demo.exception;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import ra.demo.model.dto.response.ApiResponse;

import java.util.LinkedHashMap;
import java.util.Map;

@ControllerAdvice
@Slf4j
public class GlobalExceptionHandler {
    @ExceptionHandler({org.springframework.dao.OptimisticLockingFailureException.class,
            jakarta.persistence.OptimisticLockException.class, org.springframework.dao.PessimisticLockingFailureException.class})
    public ResponseEntity<?> concurrentChange(Exception e) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(new ApiResponse(false, "Dữ liệu vừa thay đổi. Vui lòng tải lại trước khi tiếp tục."));
    }

    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    public ResponseEntity<?> invalidPayload(Exception e) {
        if (e.getCause() instanceof tools.jackson.core.JacksonException error && !error.getPath().isEmpty()) {
            String field = error.getPath().getFirst().getPropertyName();
            if (field != null) {
                String message = "Sai định dạng. Vui lòng kiểm tra lại giá trị đã nhập.";
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", message, "fieldErrors", Map.of(field, message)));
            }
        }
        return ResponseEntity.badRequest().body(new ApiResponse(false, "Dữ liệu yêu cầu không hợp lệ."));
    }


    @ExceptionHandler(CustomException.class)
    public ResponseEntity<?> handleCustomException(CustomException e) {
        log.warn("CustomException: {}", e.getMessage());
        return ResponseEntity.status(e.getStatus())
                .body(new ApiResponse(false, e.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> handleValidationExceptions(MethodArgumentNotValidException e) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldError error : e.getBindingResult().getFieldErrors()) {
            errors.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
        String message = errors.values().stream().findFirst().orElse("Kiểm tra lại dữ liệu đã nhập.");
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", message, "fieldErrors", errors));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<?> handleAccessDeniedException(AccessDeniedException e) {
        log.warn("Access denied: {}", e.getMessage());
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(new ApiResponse(false, "Bạn không có quyền thực hiện hành động này."));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<?> handleMaxUploadSizeException(MaxUploadSizeExceededException e) {
        log.warn("File upload too large: {}", e.getMessage());
        return ResponseEntity.badRequest()
                .body(new ApiResponse(false, "File tải lên vượt quá kích thước cho phép (tối đa 10MB)."));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> handleIllegalArgumentException(IllegalArgumentException e) {
        log.warn("IllegalArgumentException: {}", e.getMessage());
        return ResponseEntity.badRequest()
                .body(new ApiResponse(false, e.getMessage()));
    }

    @ExceptionHandler(org.springframework.security.authentication.BadCredentialsException.class)
    public ResponseEntity<?> handleBadCredentialsException(org.springframework.security.authentication.BadCredentialsException e) {
        log.warn("Bad credentials attempt: {}", e.getMessage());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ApiResponse(false, "Email/SĐT hoặc mật khẩu không chính xác."));
    }

    @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
    public ResponseEntity<?> conflict(org.springframework.dao.DataIntegrityViolationException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(new ApiResponse(false, "Dữ liệu đã tồn tại hoặc xung đột với giao dịch khác."));
    }

    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<?> handleDataAccessException(org.springframework.dao.DataAccessException e) {
        log.error("Database access exception occurred: ", e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ApiResponse(false, "Đã xảy ra lỗi khi xử lý dữ liệu. Vui lòng thử lại sau."));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<?> handleRuntimeException(RuntimeException e) {
        log.error("RuntimeException: ", e);
        String msg = e.getMessage();
        if (msg == null || msg.isBlank() || msg.contains("Exception") || msg.contains("SQL") || msg.contains("Hibernate") || msg.contains("database") || msg.contains("NullPointer")) {
            msg = "Đã xảy ra lỗi trong quá trình xử lý yêu cầu.";
        }
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ApiResponse(false, msg));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> handleAllExceptions(Exception e) {
        log.error("Unhandled exception: ", e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ApiResponse(false, "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau."));
    }
}
