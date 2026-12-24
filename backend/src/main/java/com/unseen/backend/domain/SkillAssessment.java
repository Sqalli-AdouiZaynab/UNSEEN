package com.unseen.backend.domain;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

/** Assessment of one skill. A score always comes with evidence; without evidence the score is null. */
public record SkillAssessment(String rubricId, Integer score, String feedback, List<UUID> evidenceMessageIds) {

    public SkillAssessment {
        Checks.text(rubricId, "rubricId");
        Checks.text(feedback, "feedback");
        evidenceMessageIds = List.copyOf(Objects.requireNonNull(evidenceMessageIds, "evidenceMessageIds is required"));
        if (score == null) {
            if (!evidenceMessageIds.isEmpty()) {
                throw new IllegalArgumentException("An assessment without a score must not cite evidence");
            }
        } else {
            Checks.range(score, 1, 5, "score");
            if (evidenceMessageIds.isEmpty()) {
                throw new IllegalArgumentException("A score must cite at least one learner message");
            }
        }
        if (evidenceMessageIds.stream().distinct().count() != evidenceMessageIds.size()) {
            throw new IllegalArgumentException("Evidence must not be repeated");
        }
    }
}
