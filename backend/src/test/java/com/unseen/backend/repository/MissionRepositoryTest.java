package com.unseen.backend.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.unseen.backend.domain.Mission;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.core.io.ClassPathResource;

class MissionRepositoryTest {

    @Test
    void loadsTheWorkplaceConflictMission() throws IOException {
        Mission mission = new MissionRepository().getMission();

        assertThat(mission.id()).isEqualTo("workplace-conflict");
        assertThat(mission.maxTurns()).isEqualTo(8);
        assertThat(mission.surpriseEvent().triggerTurn()).isEqualTo(4);
        assertThat(mission.rubrics()).isNotEmpty();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            "initialTrust": 2,       | "initialTrust": 6,
            "initialTrust": 2,       | ''
            "initialFrustration": 3, | "initialFrustration": -1,
            "maxTurns": 8,           | "maxTurns": 9,
            "triggerTurn": 4,        | "triggerTurn": 8,
            "id": "empathy"          | "id": "accountability"
            "maxTurns": 8,           | "maxTurns": 8, "typo": 1,
            """)
    void rejectsAnInvalidMission(String original, String replacement) throws IOException {
        String valid = new ClassPathResource("missions/workplace-conflict.json")
                .getContentAsString(StandardCharsets.UTF_8);
        assertThat(valid).contains(original);
        byte[] invalid = valid.replace(original, replacement).getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> MissionRepository.parse(invalid)).isInstanceOf(RuntimeException.class);
    }
}
