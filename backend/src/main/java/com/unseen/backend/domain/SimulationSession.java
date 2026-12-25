package com.unseen.backend.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Authoritative state of one simulation. Not thread-safe: callers must run one turn at a time.
 */
public class SimulationSession {

    public static final int MIN_METER = 0;
    public static final int MAX_METER = 5;

    private static final int RESOLVED_MIN_TRUST = 4;
    private static final int RESOLVED_MAX_FRUSTRATION = 2;
    private static final int ESCALATED_MAX_TRUST = 1;

    private final UUID id = UUID.randomUUID();
    private final Mission mission;
    private final List<DialogueMessage> messages = new ArrayList<>();
    private SessionStatus status = SessionStatus.CREATED;
    private int turnCount;
    private int trust;
    private int frustration;
    private EndingType ending;
    private boolean surpriseTriggered;
    private EvaluationReport evaluationReport;

    public SimulationSession(Mission mission) {
        this.mission = mission;
        this.trust = mission.initialTrust();
        this.frustration = mission.initialFrustration();
    }

    /** Opens the session with the character's first line. */
    public void start() {
        if (status != SessionStatus.CREATED) {
            throw new IllegalStateException("Session has already started");
        }
        messages.add(newMessage(1, SpeakerType.CHARACTER, mission.character().initialDialogue()));
        status = SessionStatus.IN_PROGRESS;
    }

    public void ensureAcceptsTurn() {
        if (status != SessionStatus.IN_PROGRESS) {
            throw new TurnNotAllowedException(status == SessionStatus.FINISHED
                    ? "The session has finished" : "The session has not started");
        }
    }

    /** Whether the surprise event occurs during the turn about to be played. */
    public boolean isSurpriseDue() {
        return !surpriseTriggered && turnCount + 1 == mission.surpriseEvent().triggerTurn();
    }

    /** Records a complete turn: both messages and the meter changes, or nothing if any part is invalid. */
    public void recordTurn(String learnerText, String characterText, int trustChange, int frustrationChange) {
        int next = messages.size() + 1;
        DialogueMessage learnerMessage = newMessage(next, SpeakerType.LEARNER, learnerText);
        DialogueMessage characterMessage = newMessage(next + 1, SpeakerType.CHARACTER, characterText);
        applyTurn(trustChange, frustrationChange);
        messages.add(learnerMessage);
        messages.add(characterMessage);
    }

    /** Advances the turn counter, meters and surprise event, then finishes the session if an ending is reached. */
    public void applyTurn(int trustChange, int frustrationChange) {
        ensureAcceptsTurn();
        Checks.range(trustChange, -1, 1, "trustChange");
        Checks.range(frustrationChange, -1, 1, "frustrationChange");
        if (trustChange * frustrationChange > 0 || turnCount >= mission.maxTurns()) {
            throw new IllegalArgumentException("Invalid turn transition");
        }
        if (isSurpriseDue()) {
            surpriseTriggered = true;
        }
        trust = Math.clamp(trust + trustChange, MIN_METER, MAX_METER);
        frustration = Math.clamp(frustration + frustrationChange, MIN_METER, MAX_METER);
        turnCount++;
        if (reachedEnding() != null) {
            finish();
        }
    }

    /** Closes the session with the ending its state has reached. */
    public void finish() {
        if (status != SessionStatus.IN_PROGRESS) {
            throw new IllegalStateException("Session is not in progress");
        }
        EndingType reached = reachedEnding();
        if (reached == null) {
            throw new IllegalStateException("Session has not reached an ending");
        }
        ending = reached;
        status = SessionStatus.FINISHED;
    }

    /** Endings start after the surprise turn, so the learner always gets to respond to the event. */
    private EndingType reachedEnding() {
        if (turnCount <= mission.surpriseEvent().triggerTurn()) {
            return null;
        }
        if (trust >= RESOLVED_MIN_TRUST && frustration <= RESOLVED_MAX_FRUSTRATION) {
            return EndingType.RESOLVED;
        }
        if (frustration == MAX_METER && trust <= ESCALATED_MAX_TRUST) {
            return EndingType.ESCALATED;
        }
        return turnCount >= mission.maxTurns() ? EndingType.UNRESOLVED : null;
    }

    public void ensureFinished() {
        if (status != SessionStatus.FINISHED) {
            throw new SessionNotFinishedException();
        }
    }

    /** Stores the report, once, after checking it against the mission's rubrics and this session's transcript. */
    public void attachReport(EvaluationReport report) {
        ensureFinished();
        if (evaluationReport != null) {
            throw new IllegalStateException("Session already has a report");
        }
        Set<String> expectedRubrics = mission.rubrics().stream().map(SkillRubric::id).collect(Collectors.toSet());
        Set<String> assessedRubrics = report.assessments().stream()
                .map(SkillAssessment::rubricId).collect(Collectors.toSet());
        if (!assessedRubrics.equals(expectedRubrics)) {
            throw new IllegalArgumentException(
                    "The report must assess the rubrics %s, but assesses %s".formatted(expectedRubrics, assessedRubrics));
        }
        var learnerMessages = messages.stream()
                .filter(message -> message.speaker() == SpeakerType.LEARNER)
                .collect(Collectors.toMap(DialogueMessage::id, message -> message));
        for (SkillAssessment assessment : report.assessments()) {
            if (!learnerMessages.keySet().containsAll(assessment.evidenceMessageIds())) {
                throw new InvalidEvidenceException();
            }
            if (assessment.score() != null) {
                var citations = assessment.evidenceMessageIds().stream().map(learnerMessages::get).toList();
                if (!WorkplaceEvidence.allowedScores(assessment.rubricId(), citations).contains(assessment.score())) {
                    throw new IllegalArgumentException("Cited text does not support this assessment");
                }
            }
        }
        evaluationReport = report;
    }

    public static final class InvalidEvidenceException extends IllegalArgumentException {
        private InvalidEvidenceException() {
            super("A citation does not identify a learner message in this session");
        }
    }

    private static DialogueMessage newMessage(int sequenceNumber, SpeakerType speaker, String content) {
        return new DialogueMessage(UUID.randomUUID(), sequenceNumber, speaker, content);
    }

    public UUID getId() {
        return id;
    }

    public String getMissionId() {
        return mission.id();
    }

    public Mission getMission() {
        return mission;
    }

    public SessionStatus getStatus() {
        return status;
    }

    public EndingType getEnding() {
        return ending;
    }

    public int getTurnCount() {
        return turnCount;
    }

    public int getTrust() {
        return trust;
    }

    public int getFrustration() {
        return frustration;
    }

    public boolean isSurpriseTriggered() {
        return surpriseTriggered;
    }

    /** Null until a report has been attached. */
    public EvaluationReport getEvaluationReport() {
        return evaluationReport;
    }

    public List<DialogueMessage> getMessages() {
        return List.copyOf(messages);
    }
}
