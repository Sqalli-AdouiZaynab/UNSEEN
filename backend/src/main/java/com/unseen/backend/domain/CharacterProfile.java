package com.unseen.backend.domain;

public record CharacterProfile(String name, String personality, String motivation, String initialDialogue) {

    public CharacterProfile {
        Checks.text(name, "character.name");
        Checks.text(personality, "character.personality");
        Checks.text(motivation, "character.motivation");
        Checks.text(initialDialogue, "character.initialDialogue");
    }
}
