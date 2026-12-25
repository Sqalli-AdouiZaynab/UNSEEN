package com.unseen.backend.ai;

import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SimulationSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.ollama.api.OllamaChatOptions;
import org.springframework.stereotype.Component;
import java.util.Set;
import tools.jackson.databind.JsonNode;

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
                "reply": { "type": "string", "minLength": 1, "maxLength": 600 }
              },
              "required": ["trustDelta", "frustrationDelta", "reply"],
              "additionalProperties": false
            }
            """;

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
                    .options(OllamaChatOptions.builder().numPredict(96).outputSchema(OUTPUT_SCHEMA))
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
        JsonNode answer = ModelJson.object(json);
        ModelJson.fields(answer, Set.of("reply", "trustDelta", "frustrationDelta"));
        if (!answer.get("reply").isString() || !answer.get("trustDelta").isInt()
                || !answer.get("frustrationDelta").isInt()) {
            throw ModelJson.invalid();
        }
        return new AiTurnProposal(answer.get("reply").stringValue(), answer.get("trustDelta").intValue(),
                answer.get("frustrationDelta").intValue());
    }
}
