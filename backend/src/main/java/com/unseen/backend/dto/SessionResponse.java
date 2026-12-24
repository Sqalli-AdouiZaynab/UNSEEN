package com.unseen.backend.dto;

import com.unseen.backend.domain.EndingType;
import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SessionStatus;
import com.unseen.backend.domain.SimulationSession;
import java.util.List;
import java.util.UUID;

/**
 * Snapshot of a session, including its full transcript.
 *
 * @param ending null until the session has finished
 * @param surpriseEvent description of the event, null until it has occurred
 */
public record SessionResponse(
        UUID id,
        String missionId,
        String missionTitle,
        String missionContext,
        String characterName,
        SessionStatus status,
        EndingType ending,
        int turnCount,
        int maxTurns,
        int trust,
        int frustration,
        String surpriseEvent,
        List<MessageResponse> messages) {

    public static SessionResponse from(SimulationSession session) {
        Mission mission = session.getMission();
        return new SessionResponse(
                session.getId(),
                mission.id(),
                mission.title(),
                mission.context(),
                mission.character().name(),
                session.getStatus(),
                session.getEnding(),
                session.getTurnCount(),
                mission.maxTurns(),
                session.getTrust(),
                session.getFrustration(),
                session.isSurpriseTriggered() ? mission.surpriseEvent().description() : null,
                session.getMessages().stream().map(MessageResponse::from).toList());
    }
}
