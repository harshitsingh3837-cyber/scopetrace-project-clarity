package com.scopetrace.backend.service;

import com.scopetrace.backend.dto.ProjectAnalysis;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ProjectService {

    private record Feature(String name, Pattern pattern) {
    }

    private static final Pattern ECOMMERCE = words("e-?commerce|online (store|shop)");
    private static final Pattern MOBILE_APP = words("android|ios|mobile app");
    private static final Pattern WEBSITE = words("website|web site|landing page");
    private static final Pattern PAGE_COUNT =
            Pattern.compile("(?<![\\d.,])(\\d{1,3})[\\s-]*pages?\\b");
    private static final Pattern DEADLINE = Pattern.compile(
            "\\b(?:within|in|deadline is|deadline of)\\s+(\\d{1,3}\\s+(?:day|week|month)s?)\\b");

    private static final List<Feature> FEATURES = List.of(
            new Feature("LOGIN", words("log ?in|sign ?up|authentication|user accounts?")),
            new Feature("PAYMENT", words("payments?|checkout")),
            new Feature("SHOPPING_CART", words("cart")),
            new Feature("ADMIN_PANEL", words("admin (panel|dashboard)")),
            new Feature("SEARCH", words("search")),
            new Feature("CONTACT_FORM", words("contact (form|page)")),
            new Feature("BOOKING", words("bookings?|appointments?|reservations?"))
    );

    public ProjectAnalysis analyzeProject(String clientText) {

        String text = clientText.trim().toLowerCase(Locale.ROOT);

        String projectType = detectProjectType(text);
        String pages = findFirst(PAGE_COUNT, text);
        Integer pageCount = pages == null ? null : Integer.valueOf(pages);
        String deadline = findFirst(DEADLINE, text);

        List<String> features = FEATURES.stream()
                .filter(feature -> feature.pattern().matcher(text).find())
                .map(Feature::name)
                .toList();

        String complexity = rateComplexity(projectType, pageCount, features);

        return new ProjectAnalysis(projectType, pageCount, deadline, features, complexity);
    }

    private static Pattern words(String options) {
        return Pattern.compile("\\b(" + options + ")\\b");
    }

    private String findFirst(Pattern pattern, String text) {
        Matcher matcher = pattern.matcher(text);
        return matcher.find() ? matcher.group(1) : null;
    }

    private String detectProjectType(String text) {
        if (ECOMMERCE.matcher(text).find()) {
            return "E_COMMERCE";
        }
        if (MOBILE_APP.matcher(text).find()) {
            return "MOBILE_APP";
        }
        if (WEBSITE.matcher(text).find()) {
            return "WEBSITE";
        }
        return "UNKNOWN";
    }

    private String rateComplexity(String type, Integer pageCount, List<String> features) {
        if (type.equals("UNKNOWN") && pageCount == null && features.isEmpty()) {
            return "UNKNOWN";
        }

        int score = features.size();
        if (type.equals("E_COMMERCE") || type.equals("MOBILE_APP")) {
            score += 2;
        }
        if (pageCount != null && pageCount > 10) {
            score += 1;
        }

        if (score >= 5) {
            return "HIGH";
        }
        return score >= 2 ? "MEDIUM" : "LOW";
    }
}