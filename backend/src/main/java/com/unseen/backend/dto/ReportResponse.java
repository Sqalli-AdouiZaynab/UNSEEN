package com.unseen.backend.dto;

import com.unseen.backend.domain.EndingType;
import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.domain.SkillAssessment;
import com.unseen.backend.domain.SkillRubric;
import java.util.List;
import java.util.UUID;

/** Provisional feedback on a finished session. The ending comes from the session, never from the model. */
public record ReportResponse(UUID sessionId, EndingType ending, String summary, List<Assessment> assessments) {

    /** @param score 1 to 5, or null when the learner's messages gave too little evidence */
    public record Assessment(
            String rubricId, String skillName, Integer score, String feedback, List<UUID> evidenceMessageIds) {
    }

    public static ReportResponse from(SimulationSession session) {
        return new ReportResponse(
                session.getId(),
                session.getEnding(),
                session.getEvaluationReport().summary(),
                session.getEvaluationReport().assessments().stream()
                        .map(assessment -> toAssessment(assessment, session.getMission()))
                        .toList());
    }

    private static Assessment toAssessment(SkillAssessment assessment, Mission mission) {
        String skillName = mission.rubrics().stream()
                .filter(rubric -> rubric.id().equals(assessment.rubricId()))
                .map(SkillRubric::skillName)
                .findFirst().orElseThrow();
        return new Assessment(assessment.rubricId(), skillName, assessment.score(), assessment.feedback(),
                assessment.evidenceMessageIds());
    }
}
