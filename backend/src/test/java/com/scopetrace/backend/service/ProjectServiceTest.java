package com.scopetrace.backend.service;

import com.scopetrace.backend.dto.ProjectAnalysis;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ProjectServiceTest {

    private final ProjectService service = new ProjectService();

    @Test
    void readsAllDetails() {
        ProjectAnalysis result = service.analyzeProject(
                "I need a 5 page website with login and online payment within 2 weeks");

        assertEquals("WEBSITE", result.projectType());
        assertEquals(5, result.pageCount());
        assertEquals("2 weeks", result.deadline());
        assertEquals(List.of("LOGIN", "PAYMENT"), result.features());
        assertEquals("MEDIUM", result.complexity());
    }

    @Test
    void doesNotGuessMissingDetails() {
        ProjectAnalysis result = service.analyzeProject("Hello");

        assertEquals("UNKNOWN", result.projectType());
        assertNull(result.pageCount());
        assertNull(result.deadline());
        assertTrue(result.features().isEmpty());
        assertEquals("UNKNOWN", result.complexity());
    }
}
