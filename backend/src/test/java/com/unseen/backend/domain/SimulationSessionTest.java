package com.unseen.backend.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SimulationSessionTest {

    @Test
    void startsFromMissionValuesWithTheCharactersFirstLine() {
        SimulationSession session = started(2, 3);

        assertThat(session.getStatus()).isEqualTo(SessionStatus.IN_PROGRESS);
        assertThat(session.getTrust()).isEqualTo(2);
        assertThat(session.getFrustration()).isEqualTo(3);
        assertThat(session.getTurnCount()).isZero();
        assertThat(session.getMessages()).singleElement().satisfies(message -> {
            assertThat(message.speaker()).isEqualTo(SpeakerType.CHARACTER);
            assertThat(message.sequenceNumber()).isEqualTo(1);
            assertThat(message.content()).isEqualTo("What?");
        });
        assertThatThrownBy(session::start).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void recordsBothMessagesInOrder() {
        SimulationSession session = started(2, 3);

        session.recordTurn("Sorry", "Fine", 1, -1);

        assertThat(session.getTurnCount()).isEqualTo(1);
        assertThat(session.getTrust()).isEqualTo(3);
        assertThat(session.getFrustration()).isEqualTo(2);
        assertThat(session.getMessages()).extracting(DialogueMessage::content).containsExactly("What?", "Sorry", "Fine");
        assertThat(session.getMessages()).extracting(DialogueMessage::sequenceNumber).containsExactly(1, 2, 3);
        assertThat(session.getMessages()).extracting(DialogueMessage::id).doesNotHaveDuplicates();
    }

    @ParameterizedTest
    @CsvSource({"0, 5, -1, 1", "5, 0, 1, -1"})
    void metersStayWithinBounds(int trust, int frustration, int trustChange, int frustrationChange) {
        SimulationSession session = started(trust, frustration);

        session.recordTurn("a", "b", trustChange, frustrationChange);

        assertThat(session.getTrust()).isEqualTo(trust);
        assertThat(session.getFrustration()).isEqualTo(frustration);
    }

    @ParameterizedTest
    @CsvSource({"2, 0, ok", "0, -2, ok", "1, 1, ' '"})
    void anInvalidTurnChangesNothing(int trustChange, int frustrationChange, String reply) {
        SimulationSession session = started(2, 3);

        assertThatThrownBy(() -> session.recordTurn("a", reply, trustChange, frustrationChange))
                .isInstanceOf(IllegalArgumentException.class);

        assertThat(session.getTurnCount()).isZero();
        assertThat(session.getTrust()).isEqualTo(2);
        assertThat(session.getFrustration()).isEqualTo(3);
        assertThat(session.getMessages()).hasSize(1);
    }

    @Test
    void rejectsTurnsBeforeStart() {
        SimulationSession session = new SimulationSession(mission(2, 3));

        assertThatThrownBy(() -> session.recordTurn("a", "b", 0, 0)).isInstanceOf(TurnNotAllowedException.class);
        assertThatThrownBy(session::finish).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void theSurpriseEventOccursOnceAtTurnFour() {
        SimulationSession session = started(2, 3);
        for (int turn = 1; turn <= 8; turn++) {
            assertThat(session.isSurpriseDue()).as("due before turn %d", turn).isEqualTo(turn == 4);
            session.recordTurn("a", "b", 0, 0);
            assertThat(session.isSurpriseTriggered()).as("triggered after turn %d", turn).isEqualTo(turn >= 4);
        }
        assertThat(session.isSurpriseDue()).isFalse();
    }

    @Test
    void anInvalidTurnFourDoesNotConsumeTheSurpriseEvent() {
        SimulationSession session = started(2, 3);
        play(session, 3);

        assertThatThrownBy(() -> session.recordTurn("a", "b", 2, 0)).isInstanceOf(IllegalArgumentException.class);

        assertThat(session.isSurpriseTriggered()).isFalse();
        assertThat(session.isSurpriseDue()).isTrue();
    }

    @ParameterizedTest
    @CsvSource({
        "4, 2, RESOLVED", "5, 0, RESOLVED", "1, 5, ESCALATED", "0, 5, ESCALATED",
        "3, 2, ", "4, 3, ", "2, 5, ", "1, 4, ", "5, 5, "
    })
    void anEndingIsReachedAtTurnFiveAtTheEarliest(int trust, int frustration, EndingType expected) {
        SimulationSession session = started(trust, frustration);

        play(session, 4);
        assertThat(session.getStatus()).isEqualTo(SessionStatus.IN_PROGRESS);
        assertThat(session.getEnding()).isNull();
        assertThatThrownBy(session::finish).isInstanceOf(IllegalStateException.class);

        play(session, 1);
        assertThat(session.getEnding()).isEqualTo(expected);
        assertThat(session.getStatus())
                .isEqualTo(expected == null ? SessionStatus.IN_PROGRESS : SessionStatus.FINISHED);
    }

    @ParameterizedTest
    @CsvSource({"3, 2, 0, 0, UNRESOLVED", "3, 2, 1, 0, RESOLVED", "1, 4, 0, 1, ESCALATED"})
    void turnEightAlwaysEndsTheSession(
            int trust, int frustration, int trustChange, int frustrationChange, EndingType expected) {
        SimulationSession session = started(trust, frustration);
        play(session, 7);
        assertThat(session.getStatus()).isEqualTo(SessionStatus.IN_PROGRESS);

        session.recordTurn("a", "b", trustChange, frustrationChange);

        assertThat(session.getStatus()).isEqualTo(SessionStatus.FINISHED);
        assertThat(session.getEnding()).isEqualTo(expected);
    }

    @Test
    void aFinishedSessionKeepsItsLastTurnAndAcceptsNothingMore() {
        SimulationSession session = started(4, 2);
        play(session, 5);
        assertThat(session.getMessages()).hasSize(11);

        assertThatThrownBy(() -> session.recordTurn("a", "b", -1, 1)).isInstanceOf(TurnNotAllowedException.class);
        assertThatThrownBy(session::finish).isInstanceOf(IllegalStateException.class);

        assertThat(session.getTurnCount()).isEqualTo(5);
        assertThat(session.getTrust()).isEqualTo(4);
        assertThat(session.getEnding()).isEqualTo(EndingType.RESOLVED);
        assertThat(session.getMessages()).hasSize(11);
    }

    private static void play(SimulationSession session, int turns) {
        for (int i = 0; i < turns; i++) {
            session.recordTurn("a", "b", 0, 0);
        }
    }

    private static SimulationSession started(int trust, int frustration) {
        SimulationSession session = new SimulationSession(mission(trust, frustration));
        session.start();
        return session;
    }

    private static Mission mission(int trust, int frustration) {
        return new Mission("m", "title", "context", 8, trust, frustration,
                new CharacterProfile("Alex", "direct", "respect", "What?"),
                new SurpriseEvent(4, "event"),
                List.of(new SkillRubric("r", "skill", "criteria")));
    }
}
