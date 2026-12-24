package com.unseen.backend.service;

import com.unseen.backend.ai.ReportEvaluator;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.dto.ReportResponse;
import com.unseen.backend.repository.SessionRepository;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class ReportService {

    private final SessionRepository sessionRepository;
    private final ReportEvaluator reportEvaluator;

    public ReportService(SessionRepository sessionRepository, ReportEvaluator reportEvaluator) {
        this.sessionRepository = sessionRepository;
        this.reportEvaluator = reportEvaluator;
    }

    /** Evaluates a finished session once. Simultaneous requests wait for that evaluation and share its result. */
    public ReportResponse getReport(UUID sessionId) {
        SimulationSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new SessionNotFoundException(sessionId));
        synchronized (session) {
            session.ensureFinished();
            if (session.getEvaluationReport() == null) {
                evaluate(session);
            }
            return ReportResponse.from(session);
        }
    }

    private void evaluate(SimulationSession session) {
        try {
            session.attachReport(reportEvaluator.evaluate(session));
        } catch (RuntimeException e) {
            // Whatever went wrong, nothing was attached: the session stays finished and can be evaluated again.
            throw new EvaluationFailedException(e);
        }
    }
}
