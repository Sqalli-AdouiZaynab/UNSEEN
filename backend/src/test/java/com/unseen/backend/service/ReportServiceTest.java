package com.unseen.backend.service;

import static com.unseen.backend.service.ReportFixtures.firstMessageOf;
import static com.unseen.backend.service.ReportFixtures.reportWith;
import static com.unseen.backend.service.ReportFixtures.scored;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.unseen.backend.ai.AiGatewayException;
import com.unseen.backend.ai.ReportEvaluator;
import com.unseen.backend.domain.EndingType;
import com.unseen.backend.domain.EvaluationReport;
import com.unseen.backend.domain.SessionNotFinishedException;
import com.unseen.backend.domain.SessionStatus;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.domain.SkillAssessment;
import com.unseen.backend.domain.SpeakerType;
import com.unseen.backend.dto.ReportResponse;
import com.unseen.backend.repository.MissionRepository;
import com.unseen.backend.repository.SessionRepository;
import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ReportServiceTest {

    private final SessionRepository sessions = new SessionRepository();
    private final AtomicInteger evaluations = new AtomicInteger();
    private ReportEvaluator fakeEvaluator = ReportFixtures::report;
    private ReportService service;
    private SimulationSession session;

    @BeforeEach
    void setUp() throws IOException {
        service = new ReportService(sessions, evaluated -> {
            evaluations.incrementAndGet();
            return fakeEvaluator.evaluate(evaluated);
        });
        session = new SimulationSession(new MissionRepository().getMission());
        session.start();
        sessions.save(session);
    }

    @Test
    void rejectsEvidenceFromAnotherSession() {
        var other = new SimulationSession(session.getMission());
        other.start();
        other.recordTurn("What happened?", "OK", 0, 0);
        assertRejected(s -> reportWith(scored("active-listening", 4, firstMessageOf(other, SpeakerType.LEARNER))));
    }

    @Test
    void rejectsAnExistingIdThatDoesNotSupportItsRubric() {
        assertRejected(s -> reportWith(scored("active-listening", 4, s.getMessages().get(9).id())));
    }

    @Test
    void returnsAnEvidenceBackedReportWithTheSessionsEnding() {
        finishSession();

        ReportResponse report = service.getReport(session.getId());

        assertThat(report.ending()).isEqualTo(EndingType.RESOLVED);
        assertThat(report.summary()).isEqualTo("Summary.");
        assertThat(report.assessments()).hasSize(4).first().satisfies(assessment -> {
            assertThat(assessment.score()).isEqualTo(4);
            assertThat(assessment.evidenceMessageIds())
                    .containsExactly(firstMessageOf(session, SpeakerType.LEARNER));
        });
    }

    @Test
    void acceptsInsufficientEvidenceOnlyWithoutAScore() {
        finishSession();
        fakeEvaluator = s -> reportWith(new SkillAssessment("active-listening", null, "Not enough.", List.of()));

        assertThat(service.getReport(session.getId()).assessments()).allSatisfy(assessment -> {
            assertThat(assessment.score()).isNull();
            assertThat(assessment.evidenceMessageIds()).isEmpty();
        });
    }

    @Test
    void rejectsAScoreWithoutEvidence() {
        assertRejected(s -> reportWith(scored("active-listening", 4)));
    }

    @Test
    void rejectsEvidenceWithoutAScore() {
        assertRejected(s -> reportWith(new SkillAssessment(
                "active-listening", null, "Feedback.", List.of(firstMessageOf(s, SpeakerType.LEARNER)))));
    }

    @Test
    void rejectsAFabricatedEvidenceId() {
        assertRejected(s -> reportWith(
                scored("active-listening", 4, firstMessageOf(s, SpeakerType.LEARNER), UUID.randomUUID())));
    }

    @Test
    void rejectsACharacterMessageAsEvidence() {
        assertRejected(s -> reportWith(scored("active-listening", 4, firstMessageOf(s, SpeakerType.CHARACTER))));
    }

    @Test
    void rejectsAnUnknownRubric() {
        assertRejected(s -> reportWith(scored("charisma", 4, firstMessageOf(s, SpeakerType.LEARNER))));
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 6, -1})
    void rejectsAnInvalidScore(int score) {
        assertRejected(s -> reportWith(scored("active-listening", score, firstMessageOf(s, SpeakerType.LEARNER))));
    }

    @Test
    void rejectsADuplicateAssessment() {
        assertRejected(s -> reportWith(scored("empathy", 4, firstMessageOf(s, SpeakerType.LEARNER))));
    }

    @Test
    void rejectsAReportThatMissesARubric() {
        assertRejected(s -> new EvaluationReport("Summary.",
                List.of(scored("empathy", 4, firstMessageOf(s, SpeakerType.LEARNER)))));
    }

    @Test
    void refusesAReportBeforeTheSessionHasFinished() {
        assertThatThrownBy(() -> service.getReport(session.getId())).isInstanceOf(SessionNotFinishedException.class);
        assertThat(evaluations).hasValue(0);
    }

    @Test
    void evaluatesOnlyOnceForRepeatedAndSimultaneousRequests() throws Exception {
        finishSession();
        UUID id = session.getId();

        CompletableFuture<ReportResponse> first = CompletableFuture.supplyAsync(() -> service.getReport(id));
        CompletableFuture<ReportResponse> second = CompletableFuture.supplyAsync(() -> service.getReport(id));

        assertThat(first.get(5, TimeUnit.SECONDS)).isEqualTo(second.get(5, TimeUnit.SECONDS));
        assertThat(service.getReport(id)).isEqualTo(first.get());
        assertThat(evaluations).hasValue(1);
    }

    @Test
    void theSessionStaysReadableDuringAnEvaluation() throws Exception {
        finishSession();
        UUID id = session.getId();
        SimulationService simulationService = new SimulationService(new MissionRepository(), sessions, null);
        CountDownLatch evaluationStarted = new CountDownLatch(1);
        CountDownLatch releaseEvaluation = new CountDownLatch(1);
        fakeEvaluator = s -> {
            evaluationStarted.countDown();
            try {
                releaseEvaluation.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                throw new IllegalStateException(e);
            }
            return ReportFixtures.report(s);
        };

        CompletableFuture<ReportResponse> report = CompletableFuture.supplyAsync(() -> service.getReport(id));
        try {
            assertThat(evaluationStarted.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(CompletableFuture.supplyAsync(() -> simulationService.getSession(id))
                    .get(2, TimeUnit.SECONDS).status()).isEqualTo(SessionStatus.FINISHED);
        } finally {
            releaseEvaluation.countDown();
        }
        assertThat(report.get(5, TimeUnit.SECONDS).assessments()).hasSize(4);
    }

    @Test
    void anOllamaFailureLeavesTheSessionReadyForAnotherAttempt() {
        assertRejected(s -> {
            throw new AiGatewayException("down");
        });
    }

    /** The evaluation fails, the finished session is intact, and a later attempt succeeds. */
    private void assertRejected(ReportEvaluator evaluator) {
        finishSession();
        var messages = session.getMessages();
        fakeEvaluator = evaluator;

        assertThatThrownBy(() -> service.getReport(session.getId())).isInstanceOf(EvaluationFailedException.class);

        assertThat(session.getEvaluationReport()).isNull();
        assertThat(session.getStatus()).isEqualTo(SessionStatus.FINISHED);
        assertThat(session.getEnding()).isEqualTo(EndingType.RESOLVED);
        assertThat(session.getMessages()).isEqualTo(messages);

        fakeEvaluator = ReportFixtures::report;
        assertThat(service.getReport(session.getId()).assessments()).hasSize(4);
    }

    private void finishSession() {
        for (int i = 0; i < 5; i++) {
            session.recordTurn(i == 4 ? "Hello." : "How did you feel about the weekend?", "Hm.", 1, -1);
        }
    }
}
