package com.unseen.backend.ai;

import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SimulationSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.ollama.api.OllamaChatOptions;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.MapperFeature;
import tools.jackson.databind.json.JsonMapper;

@Component
class OllamaAiGateway implements AiGateway {

    private static final Logger log = LoggerFactory.getLogger(OllamaAiGateway.class);

    /** Constrains generation in Ollama. The answer is still validated in Java. */
    private static final String OUTPUT_SCHEMA = """
            {
              "type": "object",
              "properties": {
                "trustDelta": { "type": "integer", "enum": [-1, 0, 1] },
                "frustrationDelta": { "type": "integer", "enum": [-1, 0, 1] },
                "reply": { "type": "string" }
              },
              "required": ["trustDelta", "frustrationDelta", "reply"]
            }
            """;

    /** Strict on purpose: 0.5 or "1" is an invalid delta, not something to round or convert. */
    private static final JsonMapper MAPPER = JsonMapper.builder()
            .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
            .disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
            .build();

    private final ChatClient chatClient;

    OllamaAiGateway(ChatClient.Builder chatClientBuilder) {
        this.chatClient = chatClientBuilder.build();
    }

    @Override
    public AiTurnProposal proposeTurn(SimulationSession session, String learnerMessage) {
        long startedAt = System.nanoTime();
        String json;
        try {
            json = chatClient.prompt()
                    .messages(CharacterPrompt.build(session, learnerMessage))
                    .options(OllamaChatOptions.builder().outputSchema(OUTPUT_SCHEMA))
                    .call()
                    .content();
        } catch (RuntimeException e) {
            throw new AiGatewayException("The call to Ollama failed", e);
        }
        log.info("Ollama answered in {} ms", (System.nanoTime() - startedAt) / 1_000_000);
        return parse(json);
    }

    /**
     * Loads the model and lets Ollama process the prompt prefix shared by every session of the mission.
     * Generates a single token, so the cost is little more than one prompt read.
     */
    void warmUp(Mission mission) {
        SimulationSession session = new SimulationSession(mission);
        session.start();
        chatClient.prompt()
                .messages(CharacterPrompt.build(session, "Hello."))
                .options(OllamaChatOptions.builder().numPredict(1))
                .call()
                .content();
    }

    static AiTurnProposal parse(String json) {
        if (json == null || json.isBlank()) {
            throw new AiGatewayException("The model returned no content");
        }
        try {
            AiTurnProposal proposal = MAPPER.readValue(json, AiTurnProposal.class);
            if (proposal == null) {
                throw new AiGatewayException("The model returned null");
            }
            return proposal;
        } catch (JacksonException e) {
            throw new AiGatewayException("The model returned invalid JSON", e);
        }
    }
}
