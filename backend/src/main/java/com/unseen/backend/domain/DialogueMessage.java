package com.unseen.backend.domain;

import java.util.Objects;
import java.util.UUID;

public record DialogueMessage(UUID id, int sequenceNumber, SpeakerType speaker, String content) {

    public DialogueMessage {
        Objects.requireNonNull(id, "id is required");
        Objects.requireNonNull(speaker, "speaker is required");
        Checks.text(content, "content");
    }
}
