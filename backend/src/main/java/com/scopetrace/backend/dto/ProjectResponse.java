package com.scopetrace.backend.dto;

public class ProjectResponse {
    private final String message;
    private final String status;
    private final ProjectAnalysis analysis;

    public ProjectResponse(String message, String status) {
        this(message, status, null);
    }

    public ProjectResponse(String message, String status, ProjectAnalysis analysis) {
        this.message = message;
        this.status = status;
        this.analysis = analysis;
    }

    public String getMessage() {
        return message;
    }

    public String getStatus() {
        return status;
    }

    public ProjectAnalysis getAnalysis() {
        return analysis;
    }
}