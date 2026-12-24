package com.unseen.backend.dto;

import com.unseen.backend.domain.Mission;
import java.util.List;

/**
 * What a learner may know before starting a mission. Deliberately omits the surprise event, the character's
 * hidden motivation and the scoring criteria.
 */
public record MissionResponse(
        String id, String title, String context, String characterName, int maxTurns, List<Skill> skills) {

    public record Skill(String rubricId, String skillName) {
    }

    public static MissionResponse from(Mission mission) {
        return new MissionResponse(
                mission.id(),
                mission.title(),
                mission.context(),
                mission.character().name(),
                mission.maxTurns(),
                mission.rubrics().stream().map(rubric -> new Skill(rubric.id(), rubric.skillName())).toList());
    }
}
