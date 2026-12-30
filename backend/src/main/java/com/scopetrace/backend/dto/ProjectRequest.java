package com.scopetrace.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class ProjectRequest {

    @NotBlank(message = "Client project description cannot be empty")
    @Size(max = 5000, message = "Project description cannot exceed 5000 characters")
    private String clientRequest;

    public String getClientRequest() {
        return clientRequest;
    }

    public void setClientRequest(String clientRequest) {
        this.clientRequest = clientRequest;
    }
}
