package com.unseen.backend.ai;

import com.unseen.backend.domain.DialogueMessage;
import com.unseen.backend.domain.EvaluationReport;
import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.domain.SkillAssessment;
import com.unseen.backend.domain.SkillRubric;
import com.unseen.backend.domain.SpeakerType;
import com.unseen.backend.domain.WorkplaceEvidence;
import java.util.HashSet;
import java.util.Set;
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
import tools.jackson.databind.JsonNode;

/**
 * Evaluates in two short calls, because a small model handles them better than one large task:
 * it labels learner messages and selects advice. Java validates citations and fixes each score.
 */
@Component
class OllamaReportEvaluator implements ReportEvaluator {

    private static final Logger log = LoggerFactory.getLogger(OllamaReportEvaluator.class);
    private static final int LABEL_TOKENS = 300;
    private static final int SCORE_TOKENS = 600;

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
        JsonNode scores = evidence.isEmpty() ? ModelJson.MAPPER.createObjectNode() : score(mission, evidence);
        List<SkillAssessment> assessments = mission.rubrics().stream()
                .map(rubric -> assess(rubric.id(), evidence.get(rubric.id()), scores.path(rubric.id())))
                .toList();

        log.info("Report evaluated in {} ms", (System.nanoTime() - startedAt) / 1_000_000);
        return new EvaluationReport(ReportSummary.of(mission.rubrics(), assessments), assessments);
    }

    /** Messages that show a skill and messages that do the opposite. */
    private record Evidence(List<DialogueMessage> shows, List<DialogueMessage> opposite) {

        List<DialogueMessage> citations() {
            return Stream.concat(shows.stream(), opposite.stream()).toList();
        }

        List<Integer> allowedScores(String rubric) {
            return WorkplaceEvidence.allowedScores(rubric, citations());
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
            DialogueMessage message = learnerMessages.get(i);
            // Keep abstention available even when wording matches a rubric out of context.
            List<String> candidates = new ArrayList<>(List.of(EvaluationPrompt.NONE));
            for (SkillRubric rubric : mission.rubrics()) {
                switch (WorkplaceEvidence.direction(rubric.id(), message.content())) {
                    case POSITIVE -> candidates.add(EvaluationPrompt.SHOWS + rubric.id());
                    case NEGATIVE -> candidates.add(EvaluationPrompt.OPPOSITE + rubric.id());
                    case NONE -> { }
                }
            }
            properties.put(number, Map.of(
                    "type", "array",
                    "items", Map.of("type", "string", "enum", candidates),
                    "minItems", 1,
                    "maxItems", candidates.size() > 2 ? 2 : 1));
            numberedMessages.append(number).append(". ").append(quote(message)).append('\n');
        }
        JsonNode answer = ModelJson.object(generate(EvaluationPrompt.labelling(mission), numberedMessages.toString(),
                objectSchema(properties), LABEL_TOKENS));

        if (answer.propertyNames().stream().anyMatch(key -> !properties.containsKey(key))) {
            throw new AiGatewayException(Reliability.INVALID_EVIDENCE, "Unknown message reference");
        }
        ModelJson.fields(answer, properties.keySet());
        Map<String, Evidence> evidence = new LinkedHashMap<>();
        for (int i = 0; i < learnerMessages.size(); i++) {
            JsonNode messageLabels = answer.path(String.valueOf(i + 1));
            if (!messageLabels.isArray() || messageLabels.isEmpty() || messageLabels.size() > 2) {
                throw new AiGatewayException("The model did not label message " + (i + 1));
            }
            Set<String> seen = new HashSet<>();
            for (JsonNode node : messageLabels) {
                String label = node.isString() ? node.stringValue() : "";
                if (!labels.contains(label)) {
                    throw new AiGatewayException(Reliability.INVALID_EVIDENCE, "Unknown rubric label");
                }
                if (label.equals(EvaluationPrompt.NONE) && messageLabels.size() != 1
                        || !seen.add(label.substring(label.lastIndexOf(' ') + 1))) {
                    throw ModelJson.invalid();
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
        var expected = shows ? WorkplaceEvidence.Direction.POSITIVE : WorkplaceEvidence.Direction.NEGATIVE;
        if (WorkplaceEvidence.direction(rubricId, message.content()) != expected) {
            // A valid label without independent support contributes no evidence.
            Reliability.UNSUPPORTED_LABEL.record();
            return;
        }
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
            fields.put("feedback", Map.of("type", "string", "enum", EvaluationPrompt.tips(rubricId)));
            fields.put("score", Map.of("type", "integer", "enum", found.allowedScores(rubricId)));
            properties.put(rubricId, objectSchema(fields));
            sortedMessages.append(rubricId).append(" score=").append(found.allowedScores(rubricId).getFirst()).append('\n');
            appendQuotes(sortedMessages, "GOOD", found.shows());
            appendQuotes(sortedMessages, "PROBLEM", found.opposite());
        });
        JsonNode scores = ModelJson.object(generate(EvaluationPrompt.scoring(mission), sortedMessages.toString(),
                objectSchema(properties), SCORE_TOKENS));
        ModelJson.fields(scores, properties.keySet());
        return scores;
    }

    private static SkillAssessment assess(String rubricId, Evidence evidence, JsonNode proposal) {
        if (evidence == null) {
            return new SkillAssessment(rubricId, null, NOT_ENOUGH_EVIDENCE, List.of());
        }
        ModelJson.fields(proposal, Set.of("score", "feedback"));
        JsonNode score = proposal.path("score");
        JsonNode feedback = proposal.path("feedback");
        if (!score.isInt() || !feedback.isString() || !EvaluationPrompt.tips(rubricId).contains(feedback.stringValue())) {
            throw ModelJson.invalid();
        }
        int verified = evidence.allowedScores(rubricId).getFirst();
        if (verified != score.intValue()) {
            throw new AiGatewayException(Reliability.STATE_VALIDATION, "Score outside evidence bounds");
        }
        return new SkillAssessment(rubricId, verified, feedback.stringValue(),
                evidence.citations().stream().map(DialogueMessage::id).toList());
    }

    /** One structured call to Ollama. Overridden in tests. */
    String generate(String instructions, String input, Map<String, Object> schema, int maxTokens) {
        try {
            return chatClient.prompt()
                    .messages(new SystemMessage(instructions), new UserMessage(input))
                    .options(OllamaChatOptions.builder()
                            .outputSchema(ModelJson.MAPPER.writeValueAsString(schema))
                            .temperature(0.0)
                            .seed(42)
                            .numPredict(maxTokens))
                    .call()
                    .content();
        } catch (RuntimeException e) {
            throw new AiGatewayException("The call to Ollama failed", e);
        }
    }

    private static Map<String, Object> objectSchema(Map<String, Object> properties) {
        Map<String, Object> schema = new LinkedHashMap<>();
        schema.put("type", "object");
        schema.put("additionalProperties", false);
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
        return ModelJson.MAPPER.writeValueAsString(message.content());
    }
}
