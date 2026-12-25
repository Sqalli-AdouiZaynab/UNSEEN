package com.unseen.backend.ai;

import java.util.Set;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Validate the response independently of Ollama's schema enforcement. */
final class ModelJson {
    static final JsonMapper MAPPER = JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_READING_DUP_TREE_KEY)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();

    private ModelJson() {}

    static JsonNode object(String json) {
        if (json == null || json.isBlank() || json.length() > 16384) {
            throw invalid();
        }
        try {
            JsonNode result = MAPPER.readTree(json);
            if (!result.isObject()) {
                throw invalid();
            }
            return result;
        } catch (JacksonException ex) {
            throw invalid();
        }
    }

    static void fields(JsonNode object, Set<String> expected) {
        if (!object.isObject() || object.size() != expected.size() || !expected.stream().allMatch(object::has)) {
            throw invalid();
        }
    }

    static AiGatewayException invalid() {
        return new AiGatewayException(Reliability.STRUCTURED_OUTPUT, "Invalid structured model response");
    }
}
