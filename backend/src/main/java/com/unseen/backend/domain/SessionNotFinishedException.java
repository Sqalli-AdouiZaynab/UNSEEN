package com.unseen.backend.domain;

public class SessionNotFinishedException extends RuntimeException {

    public SessionNotFinishedException() {
        super("The report is available once the session has finished");
    }
}
