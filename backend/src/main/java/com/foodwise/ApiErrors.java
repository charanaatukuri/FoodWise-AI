package com.foodwise;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(ApiFailure.class)
    ResponseEntity<ApiContract.ErrorEnvelope> failure(ApiFailure failure, HttpServletRequest request) {
        return error(request, failure.status, failure.code, failure.messageKey, failure.retryable, List.of());
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ApiContract.ErrorEnvelope> tooLarge(HttpServletRequest request) {
        return error(request, 413, "IMAGE_TOO_LARGE", "ocr.imageTooLarge", false, List.of());
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ResponseEntity<ApiContract.ErrorEnvelope> media(HttpServletRequest request) {
        return error(request, 415, "UNSUPPORTED_IMAGE_TYPE", "ocr.unsupportedImage", false, List.of());
    }

    @ExceptionHandler({MissingServletRequestPartException.class, HttpMessageNotReadableException.class,
        MultipartException.class})
    ResponseEntity<ApiContract.ErrorEnvelope> malformed(HttpServletRequest request) {
        return error(request, 400, "MALFORMED_REQUEST", "errors.invalidInput", false, List.of());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiContract.ErrorEnvelope> validation(HttpServletRequest request,
                                                         MethodArgumentNotValidException exception) {
        var fields = exception.getBindingResult().getFieldErrors().stream()
            .map(field -> new ApiContract.FieldError("/metadata/" + field.getField(),
                "INVALID_VALUE", "errors.invalidInput")).toList();
        return error(request, 422, "INVALID_INPUT", "errors.invalidInput", false, fields);
    }

    private ResponseEntity<ApiContract.ErrorEnvelope> error(HttpServletRequest request, int status, String code,
            String messageKey, boolean retryable, List<ApiContract.FieldError> fields) {
        var context = RequestContext.from(request);
        return ResponseEntity.status(status).body(new ApiContract.ErrorEnvelope(context.requestId(),
            context.locale(), new ApiContract.ErrorDetail(code, messageKey, retryable, fields)));
    }
}
