package com.unseen.backend.ai;

import com.unseen.backend.domain.EvaluationReport;
import com.unseen.backend.domain.SimulationSession;

/** Boundary to the model for the final report; replaced by a fake in tests. */
public interface ReportEvaluator {

    /**
     * Proposes a report on the learner's messages. Must not modify the session.
     *
     * @throws AiGatewayException if the model is unavailable or its answer is invalid
     */
    EvaluationReport evaluate(SimulationSession session);
}
