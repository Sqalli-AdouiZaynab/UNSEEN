package com.unseen.backend.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.unseen.backend.domain.DialogueMessage;
import com.unseen.backend.domain.EvaluationReport;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.domain.SkillAssessment;
import com.unseen.backend.domain.SpeakerType;
import com.unseen.backend.repository.MissionRepository;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.ai.chat.client.ChatClient;

class OllamaReportEvaluatorTest {

    private static final String LABELS = """
            {"1": ["shows accountability"], "2": ["opposite of empathy", "opposite of accountability"],
             "3": ["shows problem-solving"], "4": ["none"], "5": ["none"]}""";
    private static final String SCORES = """
            {"accountability": {"feedback": "Take responsibility for the late handoff.", "score": 3},
             "empathy": {"feedback": "Acknowledge the cost of losing a weekend.", "score": 1},
             "problem-solving": {"feedback": "Agree on a specific task and a checkpoint.", "score": 4}}""";

    private final Deque<String> answers = new ArrayDeque<>();
    private final List<String> inputs = new ArrayList<>();
    private final OllamaReportEvaluator evaluator = new OllamaReportEvaluator(mock(ChatClient.Builder.class)) {
        @Override
        String generate(String instructions, String input, Map<String, Object> schema, int maxTokens) {
            inputs.add(input);
            return answers.remove();
        }
    };
    private SimulationSession session;

    @BeforeEach
    void setUp() throws IOException {
        session = new SimulationSession(new MissionRepository().getMission());
        session.start();
        for (String words : List.of("I was late.", "Your fault, idiot.", "I will send the draft today.", "Hi.", "OK.")) {
            session.recordTurn(words, "character reply", 1, -1);
        }
    }

    @Test
    void turnsLabelsAndScoresIntoAReport() {
        answers.addAll(List.of(LABELS, SCORES));

        EvaluationReport report = evaluator.evaluate(session);
        session.attachReport(report);

        List<UUID> learner = session.getMessages().stream()
                .filter(message -> message.speaker() == SpeakerType.LEARNER).map(DialogueMessage::id).toList();
        assertThat(report.assessments()).containsExactly(
                new SkillAssessment("active-listening", null, OllamaReportEvaluator.NOT_ENOUGH_EVIDENCE, List.of()),
                new SkillAssessment("empathy", 1, "Acknowledge the cost of losing a weekend.", List.of(learner.get(1))),
                new SkillAssessment("accountability", 3, "Take responsibility for the late handoff.",
                        List.of(learner.get(0), learner.get(1))),
                new SkillAssessment("problem-solving", 4, "Agree on a specific task and a checkpoint.",
                        List.of(learner.get(2))));
        assertThat(report.summary()).isEqualTo("You clearly showed collaborative problem solving. "
                + "You partly showed accountability. Focus next on empathy. "
                + "There was not enough evidence to assess active listening.");
        assertThat(inputs).hasSize(2).noneMatch(input -> input.contains("character"));
    }

    @Test
    void skipsScoringWhenThereIsNoEvidence() {
        answers.add("{\"1\":[\"none\"],\"2\":[\"none\"],\"3\":[\"none\"],\"4\":[\"none\"],\"5\":[\"none\"]}");

        EvaluationReport report = evaluator.evaluate(session);

        assertThat(report.assessments()).hasSize(4).allMatch(assessment -> assessment.score() == null);
        assertThat(report.summary()).contains("did not give enough evidence to assess any skill");
        assertThat(inputs).hasSize(1);
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "", "not json", "[]", "{\"1\": [\"none\"]}",
        "{\"1\":[\"shows charisma\"],\"2\":[\"none\"],\"3\":[\"none\"],\"4\":[\"none\"],\"5\":[\"none\"]}"
    })
    void rejectsInvalidLabels(String labels) {
        answers.add(labels);

        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"\"score\": 1}", "\"score\": 5}", "\"score\": 4.5}", "\"score\": null}", "\"score\": \"4\"}"})
    void rejectsAScoreTheEvidenceDoesNotAllow(String score) {
        answers.addAll(List.of(LABELS, SCORES.replace("\"score\": 1}", score.replace("1}", "3}"))));

        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
    }

    @Test
    void rejectsMissingFeedback() {
        answers.addAll(List.of(LABELS, SCORES.replace("Acknowledge the cost of losing a weekend.", " ")));

        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"\"none\",\"shows accountability\"", "\"shows accountability\",\"shows accountability\"",
            "\"shows empathy\",\"opposite of empathy\"", "\"shows empathy\",\"shows accountability\",\"shows active-listening\""})
    void rejectsInconsistentLabelSets(String labels) {
        answers.add(LABELS.replace("\"shows accountability\"", labels));
        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
        assertThat(session.getEvaluationReport()).isNull();
    }

    @Test
    void rejectsInventedTranscriptIndex() {
        answers.add(LABELS.replace("\"1\":", "\"99\":[\"shows empathy\"],\"1\":"));
        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
        assertThat(session.getEvaluationReport()).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {"You spoke in a calm voice.", "You nodded sympathetically.", "You recorded a gesture.",
            "Your microphone recorded a rising pitch.", "You promised to deliver next Friday."})
    void rejectsFabricatedObservations(String feedback) {
        answers.addAll(List.of(LABELS, SCORES.replace("Acknowledge the cost of losing a weekend.", feedback)));
        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
        assertThat(session.getEvaluationReport()).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {"\"evidenceMessageIds\":[\"wrong-id\"]", "\"score\":5", "\"voice\":true"})
    void rejectsAdditionalScoreFields(String field) {
        answers.addAll(List.of(LABELS, SCORES.replace("\"score\": 1", "\"score\": 1," + field)));
        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
    }

    @Test
    void unrelatedPositiveLabelsCannotMakeGreetingsScorable() {
        answers.add("""
                {"1":["none"],"2":["none"],"3":["none"],"4":["shows empathy"],"5":["shows accountability"]}""");
        EvaluationReport report = evaluator.evaluate(session);
        assertThat(report.assessments()).allMatch(a -> a.score() == null && a.evidenceMessageIds().isEmpty());
        assertThat(inputs).hasSize(1);
    }

    @Test
    void cannotRerollTheSameConcreteOfferToThree() {
        answers.addAll(List.of(LABELS, SCORES.replace("\"score\": 4", "\"score\": 3")));
        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
        assertThat(session.getEvaluationReport()).isNull();
    }

    @Test
    void fiveRequiresSeveralDistinctMessages() {
        answers.addAll(List.of(LABELS, SCORES.replace("\"score\": 4", "\"score\": 5")));
        assertThatThrownBy(() -> evaluator.evaluate(session)).isInstanceOf(AiGatewayException.class);
    }
}
