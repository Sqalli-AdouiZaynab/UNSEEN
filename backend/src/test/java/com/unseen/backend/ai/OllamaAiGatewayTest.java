package com.unseen.backend.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class OllamaAiGatewayTest {

    @Test
    void parsesAValidProposal() {
        assertThat(OllamaAiGateway.parse("""
                {"trustDelta": 1, "frustrationDelta": -1, "reply": " Thanks. "}"""))
                .isEqualTo(new AiTurnProposal("Thanks.", 1, -1));
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {
        "null",
        "I forgive you",
        "{\"trustDelta\": 1, \"frustrationDelta\": 0, \"reply\": \"cut of",
        "{\"trustDelta\": 1, \"frustrationDelta\": 0}",
        "{\"trustDelta\": 1, \"frustrationDelta\": 0, \"reply\": \" \"}",
        "{\"frustrationDelta\": 0, \"reply\": \"ok\"}",
        "{\"trustDelta\": 2, \"frustrationDelta\": 0, \"reply\": \"ok\"}",
        "{\"trustDelta\": 0, \"frustrationDelta\": -2, \"reply\": \"ok\"}",
        "{\"trustDelta\": 0.5, \"frustrationDelta\": 0, \"reply\": \"ok\"}",
        "{\"trustDelta\": \"1\", \"frustrationDelta\": 0, \"reply\": \"ok\"}"
    })
    void rejectsAnInvalidAnswer(String json) {
        assertThatThrownBy(() -> OllamaAiGateway.parse(json)).isInstanceOf(AiGatewayException.class);
    }
}
