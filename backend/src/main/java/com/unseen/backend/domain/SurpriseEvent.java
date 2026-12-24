package com.unseen.backend.domain;

public record SurpriseEvent(int triggerTurn, String description) {

    public SurpriseEvent {
        Checks.text(description, "surpriseEvent.description");
    }
}
