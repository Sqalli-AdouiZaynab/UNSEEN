package com.unseen.backend.domain;

public record SkillRubric(String id, String skillName, String criteria) {

    public SkillRubric {
        Checks.text(id, "rubric.id");
        Checks.text(skillName, "rubric.skillName");
        Checks.text(criteria, "rubric.criteria");
    }
}
