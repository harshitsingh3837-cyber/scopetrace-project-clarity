package com.scopetrace.backend.controller;

import com.scopetrace.backend.dto.ProjectAnalysis;
import com.scopetrace.backend.dto.ProjectRequest;
import com.scopetrace.backend.dto.ProjectResponse;
import com.scopetrace.backend.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @PostMapping("/analyze")
    public ResponseEntity<ProjectResponse> analyzeProject(
            @Valid @RequestBody ProjectRequest request) {

        ProjectAnalysis analysis = projectService.analyzeProject(request.getClientRequest());

        return ResponseEntity.ok(
                new ProjectResponse("Project analyzed successfully", "SUCCESS", analysis));
    }
}