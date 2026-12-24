package com.unseen.backend.service;

public class TurnInProgressException extends RuntimeException {

    public TurnInProgressException() {
        super("The character is still answering the previous message");
    }
}
