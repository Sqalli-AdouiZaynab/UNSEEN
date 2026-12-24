package com.unseen.backend.domain;

/** The session cannot accept a learner message in its current state. */
public class TurnNotAllowedException extends RuntimeException {

    public TurnNotAllowedException(String message) {
        super(message);
    }
}
