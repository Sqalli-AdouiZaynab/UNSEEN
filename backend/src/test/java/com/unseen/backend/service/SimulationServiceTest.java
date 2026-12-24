package com.unseen.backend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.unseen.backend.ai.AiGateway;
import com.unseen.backend.ai.AiGatewayException;
import com.unseen.backend.ai.AiTurnProposal;
import com.unseen.backend.domain.TurnNotAllowedException;
import com.unseen.backend.dto.MessageResponse;
import com.unseen.backend.dto.SessionResponse;
import com.unseen.backend.repository.MissionRepository;
import com.unseen.backend.repository.SessionRepository;
import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class SimulationServiceTest {

    private AiGateway fakeAi = (session, message) -> new AiTurnProposal("I hear you.", 1, -1);
    private SimulationService service;

    @BeforeEach
    void setUp() throws IOException {
        service = new SimulationService(new MissionRepository(), new SessionRepository(),
                (session, message) -> fakeAi.proposeTurn(session, message));
    }

    @Test
    void aTurnUpdatesTheTranscriptAndMeters() {
        SessionResponse created = service.createSession();

        SessionResponse updated = service.sendMessage(created.id(), "  I was late, sorry.  ");

        assertThat(updated.turnCount()).isEqualTo(1);
        assertThat(updated.trust()).isEqualTo(created.trust() + 1);
        assertThat(updated.frustration()).isEqualTo(created.frustration() - 1);
        assertThat(updated.messages()).extracting(MessageResponse::content)
                .containsExactly(created.messages().getFirst().content(), "I was late, sorry.", "I hear you.");
    }

    @Test
    void aFailedAiCallLeavesTheSessionUnchangedAndUsable() {
        UUID id = service.createSession().id();
        AiGateway working = fakeAi;
        fakeAi = (session, message) -> {
            throw new AiGatewayException("down");
        };
        assertThatThrownBy(() -> service.sendMessage(id, "lost")).isInstanceOf(AiGatewayException.class);

        fakeAi = working;
        SessionResponse updated = service.sendMessage(id, "kept");

        assertThat(updated.turnCount()).isEqualTo(1);
        assertThat(updated.trust()).isEqualTo(3);
        assertThat(updated.messages()).hasSize(3).extracting(MessageResponse::content).doesNotContain("lost");
    }

    @Test
    void rejectsASecondMessageWhileATurnIsRunningButNotInOtherSessions() throws Exception {
        UUID id = service.createSession().id();
        UUID otherId = service.createSession().id();
        CountDownLatch aiStarted = new CountDownLatch(1);
        CountDownLatch releaseAi = new CountDownLatch(1);
        fakeAi = (session, message) -> {
            if (message.equals("first")) {
                aiStarted.countDown();
                await(releaseAi);
            }
            return new AiTurnProposal("ok", 0, 0);
        };

        CompletableFuture<SessionResponse> first =
                CompletableFuture.supplyAsync(() -> service.sendMessage(id, "first"));
        try {
            await(aiStarted);
            assertThatThrownBy(() -> service.sendMessage(id, "second")).isInstanceOf(TurnInProgressException.class);
            assertThat(service.sendMessage(otherId, "elsewhere").turnCount()).isEqualTo(1);
        } finally {
            releaseAi.countDown();
        }

        assertThat(first.get(5, TimeUnit.SECONDS).turnCount()).isEqualTo(1);
        SessionResponse next = service.sendMessage(id, "third");
        assertThat(next.turnCount()).isEqualTo(2);
        assertThat(next.messages()).extracting(MessageResponse::content).doesNotContain("second");
    }

    @Test
    void aFailedAiCallAtTurnFourDoesNotConsumeTheSurpriseEvent() {
        UUID id = service.createSession().id();
        for (int i = 0; i < 3; i++) {
            assertThat(service.sendMessage(id, "hello").surpriseEvent()).isNull();
        }
        AiGateway working = fakeAi;
        fakeAi = (session, message) -> {
            throw new AiGatewayException("down");
        };
        assertThatThrownBy(() -> service.sendMessage(id, "hello")).isInstanceOf(AiGatewayException.class);

        fakeAi = (session, message) -> {
            assertThat(session.isSurpriseDue()).isTrue();
            return working.proposeTurn(session, message);
        };
        assertThat(service.sendMessage(id, "hello").surpriseEvent()).isNotBlank();
    }

    @Test
    void doesNotCallTheAiForAFinishedSession() {
        UUID id = service.createSession().id();
        for (int i = 0; i < 5; i++) {
            service.sendMessage(id, "hello");
        }
        fakeAi = (session, message) -> {
            throw new AssertionError("The AI must not be called");
        };
        assertThatThrownBy(() -> service.sendMessage(id, "hello")).isInstanceOf(TurnNotAllowedException.class);
    }

    @Test
    void readsTheLastCompletedStateWhileATurnIsRunning() throws Exception {
        SessionResponse created = service.createSession();
        CountDownLatch aiStarted = new CountDownLatch(1);
        CountDownLatch releaseAi = new CountDownLatch(1);
        fakeAi = (session, message) -> {
            aiStarted.countDown();
            await(releaseAi);
            return new AiTurnProposal("ok", 1, 0);
        };

        CompletableFuture<SessionResponse> turn =
                CompletableFuture.supplyAsync(() -> service.sendMessage(created.id(), "hello"));
        try {
            await(aiStarted);
            assertThat(CompletableFuture.supplyAsync(() -> service.getSession(created.id()))
                    .get(2, TimeUnit.SECONDS)).isEqualTo(created);
        } finally {
            releaseAi.countDown();
        }

        SessionResponse updated = turn.get(5, TimeUnit.SECONDS);
        assertThat(service.getSession(created.id())).isEqualTo(updated);
    }

    @Test
    void rejectsAnUnknownSession() {
        assertThatThrownBy(() -> service.getSession(UUID.randomUUID())).isInstanceOf(SessionNotFoundException.class);
        assertThatThrownBy(() -> service.sendMessage(UUID.randomUUID(), "hello"))
                .isInstanceOf(SessionNotFoundException.class);
    }

    private static void await(CountDownLatch latch) {
        try {
            assertThat(latch.await(5, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }
}
