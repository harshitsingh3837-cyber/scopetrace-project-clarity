package com.scopetrace.backend.dto;

import java.util.List;

public record ProjectAnalysis(
        String projectType,
        Integer pageCount,
        String deadline,
        List<String> features,
        String complexity
) {
}