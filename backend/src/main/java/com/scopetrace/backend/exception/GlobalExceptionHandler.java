package com.scopetrace.backend.exception;

import com.scopetrace.backend.dto.ProjectResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProjectResponse> handleValidation(MethodArgumentNotValidException ex) {
        FieldError error = ex.getBindingResult().getFieldError();
        HttpStatus status = "Size".equals(error.getCode())
                ? HttpStatus.CONTENT_TOO_LARGE
                : HttpStatus.BAD_REQUEST;

        return ResponseEntity.status(status)
                .body(new ProjectResponse(error.getDefaultMessage(), "ERROR"));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProjectResponse> handleUnreadableBody() {
        return ResponseEntity.badRequest()
                .body(new ProjectResponse("Request body is missing or invalid", "ERROR"));
    }
}