package com.unseen.backend.ai;

import com.unseen.backend.repository.MissionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Sends one small request in the background once the application is ready. A failure is only logged. */
@Component
@ConditionalOnBooleanProperty("unseen.ai.warm-up")
class OllamaWarmUp {

    private static final Logger log = LoggerFactory.getLogger(OllamaWarmUp.class);

    private final OllamaAiGateway gateway;
    private final MissionRepository missionRepository;

    OllamaWarmUp(OllamaAiGateway gateway, MissionRepository missionRepository) {
        this.gateway = gateway;
        this.missionRepository = missionRepository;
    }

    @EventListener(ApplicationReadyEvent.class)
    void start() {
        Thread.ofVirtual().name("ollama-warm-up").start(this::run);
    }

    private void run() {
        long startedAt = System.nanoTime();
        try {
            gateway.warmUp(missionRepository.getMission());
            log.info("Ollama warm-up finished in {} ms", (System.nanoTime() - startedAt) / 1_000_000);
        } catch (RuntimeException e) {
            log.warn("Ollama warm-up failed; the first reply will be slow or unavailable: {}", e.getMessage());
        }
    }
}
