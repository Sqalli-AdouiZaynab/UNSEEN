package com.unseen.backend.ai;

import com.unseen.backend.domain.SkillAssessment;
import com.unseen.backend.domain.SkillRubric;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.IntPredicate;
import java.util.stream.Collectors;

/**
 * Builds the overall summary from the assessments. Written by Java because the model sometimes praised
 * a skill that it had just scored as a problem.
 */
final class ReportSummary {

    private ReportSummary() {
    }

    static String of(List<SkillRubric> rubrics, List<SkillAssessment> assessments) {
        Map<String, String> names = rubrics.stream()
                .collect(Collectors.toMap(SkillRubric::id, rubric -> rubric.skillName().toLowerCase()));
        String notAssessed = join(assessments.stream()
                .filter(assessment -> assessment.score() == null)
                .map(assessment -> names.get(assessment.rubricId())).toList());
        if (assessments.stream().allMatch(assessment -> assessment.score() == null)) {
            return "Your messages did not give enough evidence to assess any skill. "
                    + "Next time, say more about what happened, how it affected your colleague and what you will do.";
        }

        List<String> sentences = new ArrayList<>();
        addIfPresent(sentences, "You clearly showed %s.", scored(assessments, names, score -> score >= 4));
        addIfPresent(sentences, "You partly showed %s.", scored(assessments, names, score -> score == 3));
        addIfPresent(sentences, "Focus next on %s.", scored(assessments, names, score -> score <= 2));
        addIfPresent(sentences, "There was not enough evidence to assess %s.", notAssessed);
        return String.join(" ", sentences);
    }

    private static String scored(List<SkillAssessment> assessments, Map<String, String> names, IntPredicate range) {
        return join(assessments.stream()
                .filter(assessment -> assessment.score() != null && range.test(assessment.score()))
                .map(assessment -> names.get(assessment.rubricId())).toList());
    }

    private static void addIfPresent(List<String> sentences, String template, String skills) {
        if (!skills.isEmpty()) {
            sentences.add(template.formatted(skills));
        }
    }

    private static String join(List<String> names) {
        if (names.size() < 2) {
            return String.join("", names);
        }
        return String.join(", ", names.subList(0, names.size() - 1)) + " and " + names.getLast();
    }
}
