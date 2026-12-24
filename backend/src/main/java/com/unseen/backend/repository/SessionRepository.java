package com.unseen.backend.repository;

import com.unseen.backend.domain.SimulationSession;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

/** Sessions live in memory and are lost when the application restarts. */
@Repository
public class SessionRepository {

    private final Map<UUID, SimulationSession> sessions = new ConcurrentHashMap<>();

    public void save(SimulationSession session) {
        sessions.put(session.getId(), session);
    }

    public Optional<SimulationSession> findById(UUID id) {
        return Optional.ofNullable(sessions.get(id));
    }
}
