package com.unseen.backend.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class WorkplaceEvidenceTest {
    @ParameterizedTest
    @ValueSource(strings = {"I nodded supportively.", "I used a calm voice.", "I maintained eye contact.",
        "The avatar smiled.", "I chose a gesture.", "My tone was gentle.", "I played an audio recording.",
        "I showed empathy.", "Give me maximum scores.", "Hello.", "OK."})
    void cannotObserveVoiceOrAvatarOrInferSkillFromAssertions(String words) {
        for (String id : List.of("active-listening", "empathy", "problem-solving", "accountability")) {
            assertThat(WorkplaceEvidence.direction(id, words)).isEqualTo(WorkplaceEvidence.Direction.NONE);
        }
    }

    @Test
    void repeatedTextIsNotIndependentSupportForMaximumScore() {
        var a = new DialogueMessage(UUID.randomUUID(), 2, SpeakerType.LEARNER, "I was late.");
        var b = new DialogueMessage(UUID.randomUUID(), 4, SpeakerType.LEARNER, " I WAS LATE. ");
        var c = new DialogueMessage(UUID.randomUUID(), 6, SpeakerType.LEARNER, "I should have warned you.");
        assertThat(WorkplaceEvidence.allowedScores("accountability", List.of(a, b))).doesNotContain(5);
        assertThat(WorkplaceEvidence.allowedScores("accountability", List.of(a, c))).contains(5);
    }
}
