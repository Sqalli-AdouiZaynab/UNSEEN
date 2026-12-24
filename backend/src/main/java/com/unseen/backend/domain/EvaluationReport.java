package com.unseen.backend.domain;

import java.util.List;
import java.util.Objects;

/** Provisional educational feedback. The session validates it against its mission and transcript. */
public record EvaluationReport(String summary, List<SkillAssessment> assessments) {

    public EvaluationReport {
        Checks.text(summary, "summary");
        assessments = List.copyOf(Objects.requireNonNull(assessments, "assessments is required"));
        if (assessments.stream().map(SkillAssessment::rubricId).distinct().count() != assessments.size()) {
            throw new IllegalArgumentException("Each rubric must be assessed only once");
        }
    }
}
