package com.unseen.backend.service;

import com.unseen.backend.domain.DialogueMessage;
import com.unseen.backend.domain.EvaluationReport;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.domain.SkillAssessment;
import com.unseen.backend.domain.SpeakerType;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Reports for the workplace-conflict mission. */
public final class ReportFixtures {

    private ReportFixtures() {
    }

    /** A valid report: active listening is scored on the first learner message, the rest lacks evidence. */
    public static EvaluationReport report(SimulationSession session) {
        return reportWith(scored("active-listening", 4, firstMessageOf(session, SpeakerType.LEARNER)));
    }

    /** A complete report whose first assessment is the given one. */
    static EvaluationReport reportWith(SkillAssessment first) {
        List<SkillAssessment> assessments = new ArrayList<>(List.of(first));
        for (String rubricId : List.of("empathy", "accountability", "problem-solving")) {
            assessments.add(new SkillAssessment(rubricId, null, "Not enough evidence.", List.of()));
        }
        return new EvaluationReport("Summary.", assessments);
    }

    static SkillAssessment scored(String rubricId, int score, UUID... evidence) {
        return new SkillAssessment(rubricId, score, "Feedback.", List.of(evidence));
    }

    static UUID firstMessageOf(SimulationSession session, SpeakerType speaker) {
        return session.getMessages().stream()
                .filter(message -> message.speaker() == speaker)
                .map(DialogueMessage::id)
                .findFirst().orElseThrow();
    }
}
