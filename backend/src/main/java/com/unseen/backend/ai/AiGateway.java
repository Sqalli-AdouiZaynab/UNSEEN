package com.unseen.backend.ai;

import com.unseen.backend.domain.SimulationSession;

/** Boundary to the language model; replaced by a fake in tests. */
public interface AiGateway {

    /**
     * Proposes the character's reaction to a learner message. Must not modify the session.
     *
     * @throws AiGatewayException if the model is unavailable or its answer is invalid
     */
    AiTurnProposal proposeTurn(SimulationSession session, String learnerMessage);
}
