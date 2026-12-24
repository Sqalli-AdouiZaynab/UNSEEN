package com.unseen.backend.ai;

import com.unseen.backend.domain.DialogueMessage;
import com.unseen.backend.domain.EvaluationReport;
import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.domain.SkillAssessment;
import com.unseen.backend.domain.SkillRubric;
import com.unseen.backend.domain.SpeakerType;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.ollama.api.OllamaChatOptions;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Evaluates in two short calls, because a small model handles them better than one large task:
 * it first labels each learner message, then explains and scores the evidence that Java derives from the labels.
 */
@Component
class OllamaReportEvaluator implements ReportEvaluator {

    private static final Logger log = LoggerFactory.getLogger(OllamaReportEvaluator.class);
    private static final JsonMapper MAPPER = new JsonMapper();
    private static final int LABEL_TOKENS = 300;
    private static final int SCORE_TOKENS = 600;
    private static final int MAX_FEEDBACK_LENGTH = 300;

    static final String NOT_ENOUGH_EVIDENCE = "Your messages did not give enough evidence to assess this skill.";

    private final ChatClient chatClient;

    OllamaReportEvaluator(ChatClient.Builder chatClientBuilder) {
        this.chatClient = chatClientBuilder.build();
    }

    @Override
    public EvaluationReport evaluate(SimulationSession session) {
        long startedAt = System.nanoTime();
        Mission mission = session.getMission();
        // Character messages are never sent, so they can be neither judged nor cited.
        List<DialogueMessage> learnerMessages = session.getMessages().stream()
                .filter(message -> message.speaker() == SpeakerType.LEARNER)
                .toList();

        Map<String, Evidence> evidence = findEvidence(mission, learnerMessages);
        JsonNode scores = evidence.isEmpty() ? MAPPER.createObjectNode() : score(mission, evidence);
        List<SkillAssessment> assessments = mission.rubrics().stream()
                .map(rubric -> assess(rubric.id(), evidence.get(rubric.id()), scores.path(rubric.id())))
                .toList();

        log.info("Report evaluated in {} ms", (System.nanoTime() - startedAt) / 1_000_000);
        return new EvaluationReport(ReportSummary.of(mission.rubrics(), assessments), assessments);
    }

    /** Messages that show a skill and messages that do the opposite. */
    private record Evidence(List<DialogueMessage> shows, List<DialogueMessage> opposite) {

        /** The kind of evidence limits the score: blaming someone can never earn a 4. */
        List<Integer> allowedScores() {
            if (shows.isEmpty()) {
                return List.of(1, 2);
            }
            return opposite.isEmpty() ? List.of(3, 4, 5) : List.of(2, 3);
        }
    }

    private Map<String, Evidence> findEvidence(Mission mission, List<DialogueMessage> learnerMessages) {
        List<String> labels = Stream.concat(
                Stream.of(EvaluationPrompt.NONE),
                mission.rubrics().stream().map(SkillRubric::id)
                        .flatMap(id -> Stream.of(EvaluationPrompt.SHOWS + id, EvaluationPrompt.OPPOSITE + id)))
                .toList();
        Map<String, Object> properties = new LinkedHashMap<>();
        StringBuilder numberedMessages = new StringBuilder();
        for (int i = 0; i < learnerMessages.size(); i++) {
            String number = String.valueOf(i + 1);
            properties.put(number, Map.of(
                    "type", "array",
                    "items", Map.of("type", "string", "enum", labels),
                    "minItems", 1,
                    "maxItems", 2));
            numberedMessages.append(number).append(". ").append(quote(learnerMessages.get(i))).append('\n');
        }
        JsonNode answer = parse(generate(EvaluationPrompt.labelling(mission), numberedMessages.toString(),
                objectSchema(properties), LABEL_TOKENS));

        Map<String, Evidence> evidence = new LinkedHashMap<>();
        for (int i = 0; i < learnerMessages.size(); i++) {
            JsonNode messageLabels = answer.path(String.valueOf(i + 1));
            if (!messageLabels.isArray() || messageLabels.isEmpty()) {
                throw new AiGatewayException("The model did not label message " + (i + 1));
            }
            for (JsonNode node : messageLabels) {
                String label = node.isString() ? node.stringValue() : "";
                if (!labels.contains(label)) {
                    throw new AiGatewayException("The model used an unknown label: " + node);
                }
                addEvidence(evidence, label, learnerMessages.get(i));
            }
        }
        return evidence;
    }

    private static void addEvidence(Map<String, Evidence> evidence, String label, DialogueMessage message) {
        if (label.equals(EvaluationPrompt.NONE)) {
            return;
        }
        boolean shows = label.startsWith(EvaluationPrompt.SHOWS);
        String rubricId = label.substring((shows ? EvaluationPrompt.SHOWS : EvaluationPrompt.OPPOSITE).length());
        Evidence found = evidence.computeIfAbsent(rubricId, id -> new Evidence(new ArrayList<>(), new ArrayList<>()));
        List<DialogueMessage> messages = shows ? found.shows() : found.opposite();
        if (!messages.contains(message)) {
            messages.add(message);
        }
    }

    private JsonNode score(Mission mission, Map<String, Evidence> evidence) {
        Map<String, Object> properties = new LinkedHashMap<>();
        StringBuilder sortedMessages = new StringBuilder();
        evidence.forEach((rubricId, found) -> {
            Map<String, Object> fields = new LinkedHashMap<>();
            fields.put("feedback", Map.of("type", "string", "maxLength", MAX_FEEDBACK_LENGTH));
            fields.put("score", Map.of("type", "integer", "enum", found.allowedScores()));
            properties.put(rubricId, objectSchema(fields));
            sortedMessages.append(rubricId).append('\n');
            appendQuotes(sortedMessages, "GOOD", found.shows());
            appendQuotes(sortedMessages, "PROBLEM", found.opposite());
        });
        return parse(generate(EvaluationPrompt.scoring(mission), sortedMessages.toString(),
                objectSchema(properties), SCORE_TOKENS));
    }

    private static SkillAssessment assess(String rubricId, Evidence evidence, JsonNode proposal) {
        if (evidence == null) {
            return new SkillAssessment(rubricId, null, NOT_ENOUGH_EVIDENCE, List.of());
        }
        JsonNode score = proposal.path("score");
        JsonNode feedback = proposal.path("feedback");
        if (!score.isInt() || !evidence.allowedScores().contains(score.intValue())) {
            throw new AiGatewayException("The model proposed an invalid score for " + rubricId + ": " + score);
        }
        if (!feedback.isString() || feedback.stringValue().isBlank()) {
            throw new AiGatewayException("The model gave no feedback for " + rubricId);
        }
        return new SkillAssessment(rubricId, score.intValue(), feedback.stringValue().strip(),
                Stream.concat(evidence.shows().stream(), evidence.opposite().stream())
                        .distinct()
                        .map(DialogueMessage::id)
                        .toList());
    }

    /** One structured call to Ollama. Overridden in tests. */
    String generate(String instructions, String input, Map<String, Object> schema, int maxTokens) {
        try {
            return chatClient.prompt()
                    .messages(new SystemMessage(instructions), new UserMessage(input))
                    .options(OllamaChatOptions.builder()
                            .outputSchema(MAPPER.writeValueAsString(schema))
                            .temperature(0.2)
                            .numPredict(maxTokens))
                    .call()
                    .content();
        } catch (RuntimeException e) {
            throw new AiGatewayException("The call to Ollama failed", e);
        }
    }

    private static JsonNode parse(String json) {
        try {
            JsonNode node = json == null ? null : MAPPER.readTree(json);
            if (node == null || !node.isObject()) {
                throw new AiGatewayException("The model did not return a JSON object");
            }
            return node;
        } catch (JacksonException e) {
            throw new AiGatewayException("The model returned invalid JSON", e);
        }
    }

    private static Map<String, Object> objectSchema(Map<String, Object> properties) {
        Map<String, Object> schema = new LinkedHashMap<>();
        schema.put("type", "object");
        schema.put("properties", properties);
        schema.put("required", List.copyOf(properties.keySet()));
        return schema;
    }

    private static void appendQuotes(StringBuilder text, String heading, List<DialogueMessage> messages) {
        if (!messages.isEmpty()) {
            text.append("  ").append(heading).append(": ")
                    .append(messages.stream().map(OllamaReportEvaluator::quote).collect(Collectors.joining(" ")))
                    .append('\n');
        }
    }

    private static String quote(DialogueMessage message) {
        return MAPPER.writeValueAsString(message.content());
    }
}
