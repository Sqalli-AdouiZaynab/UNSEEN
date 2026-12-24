package com.unseen.backend.service;

import java.util.UUID;

public class SessionNotFoundException extends RuntimeException {

    public SessionNotFoundException(UUID id) {
        super("No session with id " + id);
    }
}
