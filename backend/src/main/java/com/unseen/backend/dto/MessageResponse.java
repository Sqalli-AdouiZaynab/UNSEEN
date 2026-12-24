package com.unseen.backend.dto;

import com.unseen.backend.domain.DialogueMessage;
import com.unseen.backend.domain.SpeakerType;
import java.util.UUID;

public record MessageResponse(UUID id, int sequenceNumber, SpeakerType speaker, String content) {

    static MessageResponse from(DialogueMessage message) {
        return new MessageResponse(message.id(), message.sequenceNumber(), message.speaker(), message.content());
    }
}
