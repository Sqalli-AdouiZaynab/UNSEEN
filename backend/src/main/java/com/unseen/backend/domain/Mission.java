package com.unseen.backend.domain;

import java.util.List;
import java.util.Objects;

/** An immutable scenario definition. An invalid mission cannot be constructed. */
public record Mission(
        String id,
        String title,
        String context,
        int maxTurns,
        int initialTrust,
        int initialFrustration,
        CharacterProfile character,
        SurpriseEvent surpriseEvent,
        List<SkillRubric> rubrics) {

    public static final int MAX_TURNS_LIMIT = 8;

    public Mission {
        Checks.text(id, "id");
        Checks.text(title, "title");
        Checks.text(context, "context");
        Checks.range(maxTurns, 2, MAX_TURNS_LIMIT, "maxTurns");
        Checks.range(initialTrust, SimulationSession.MIN_METER, SimulationSession.MAX_METER, "initialTrust");
        Checks.range(initialFrustration, SimulationSession.MIN_METER, SimulationSession.MAX_METER,
                "initialFrustration");
        Objects.requireNonNull(character, "character is required");
        Objects.requireNonNull(surpriseEvent, "surpriseEvent is required");
        // At least one turn must follow the event, so the learner can respond to it.
        Checks.range(surpriseEvent.triggerTurn(), 1, maxTurns - 1, "surpriseEvent.triggerTurn");
        rubrics = List.copyOf(Objects.requireNonNull(rubrics, "rubrics is required"));
        if (rubrics.isEmpty()) {
            throw new IllegalArgumentException("rubrics must contain at least one rubric");
        }
        if (rubrics.stream().map(SkillRubric::id).distinct().count() != rubrics.size()) {
            throw new IllegalArgumentException("rubric ids must be unique");
        }
    }
}
