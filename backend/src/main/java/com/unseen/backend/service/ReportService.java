package com.unseen.backend.service;

import com.unseen.backend.ai.ReportEvaluator;
import com.unseen.backend.ai.Reliability;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.dto.ReportResponse;
import com.unseen.backend.repository.SessionRepository;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

@Service
public class ReportService {

    private final SessionRepository sessionRepository;
    private final ReportEvaluator reportEvaluator;

    /** One lock per evaluated session, separate from the session's own so it stays readable during a slow evaluation. */
    private final Map<UUID, Object> evaluationLocks = new ConcurrentHashMap<>();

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
        }
        // The transcript of a finished session no longer changes, so it can be evaluated without the session lock.
        synchronized (evaluationLocks.computeIfAbsent(sessionId, id -> new Object())) {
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
            if (e instanceof SimulationSession.InvalidEvidenceException) {
                Reliability.INVALID_EVIDENCE.record();
            } else {
                Reliability.failure(e);
            }
            // Whatever went wrong, nothing was attached: the session stays finished and can be evaluated again.
            throw new EvaluationFailedException(e);
        }
    }
}
