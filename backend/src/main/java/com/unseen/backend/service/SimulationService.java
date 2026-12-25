package com.unseen.backend.service;

import com.unseen.backend.ai.AiGateway;
import com.unseen.backend.ai.AiGatewayException;
import com.unseen.backend.ai.DialogueGuard;
import com.unseen.backend.ai.Reliability;
import com.unseen.backend.ai.AiTurnProposal;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.dto.MissionResponse;
import com.unseen.backend.dto.SessionResponse;
import com.unseen.backend.repository.MissionRepository;
import com.unseen.backend.repository.SessionRepository;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

@Service
public class SimulationService {

    private final MissionRepository missionRepository;
    private final SessionRepository sessionRepository;
    private final AiGateway aiGateway;

    /** Sessions with a running turn. A second message is rejected rather than queued behind a slow AI call. */
    private final Set<UUID> activeTurns = ConcurrentHashMap.newKeySet();

    public SimulationService(
            MissionRepository missionRepository, SessionRepository sessionRepository, AiGateway aiGateway) {
        this.missionRepository = missionRepository;
        this.sessionRepository = sessionRepository;
        this.aiGateway = aiGateway;
    }

    public List<MissionResponse> getMissions() {
        return List.of(MissionResponse.from(missionRepository.getMission()));
    }

    public SessionResponse createSession() {
        SimulationSession session = new SimulationSession(missionRepository.getMission());
        session.start();
        SessionResponse response = SessionResponse.from(session);
        sessionRepository.save(session);
        return response;
    }

    /** Returns the last completed state, even while a turn or an evaluation is running. */
    public SessionResponse getSession(UUID sessionId) {
        SimulationSession session = findSession(sessionId);
        synchronized (session) {
            return SessionResponse.from(session);
        }
    }

    public SessionResponse sendMessage(UUID sessionId, String content) {
        SimulationSession session = findSession(sessionId);
        if (!activeTurns.add(sessionId)) {
            throw new TurnInProgressException();
        }
        try {
            session.ensureAcceptsTurn();
            String learnerMessage = content.strip();
            DialogueGuard.checkInput(learnerMessage);
            // The session changes only after the AI call has succeeded and its proposal is valid.
            AiTurnProposal proposal = aiGateway.proposeTurn(session, learnerMessage);
            DialogueGuard.checkReply(session, learnerMessage, proposal);
            // The lock keeps other requests from reading the session halfway through its last turn.
            synchronized (session) {
                session.recordTurn(
                        learnerMessage, proposal.reply(), proposal.trustDelta(), proposal.frustrationDelta());
                return SessionResponse.from(session);
            }
        } catch (AiGatewayException e) {
            Reliability.failure(e);
            throw e;
        } finally {
            activeTurns.remove(sessionId);
        }
    }

    private SimulationSession findSession(UUID sessionId) {
        return sessionRepository.findById(sessionId).orElseThrow(() -> new SessionNotFoundException(sessionId));
    }
}
