package com.unseen.backend.service;

public class EvaluationFailedException extends RuntimeException {

    public EvaluationFailedException(Throwable cause) {
        super("The report could not be generated. Your finished session is unchanged; please try again.", cause);
    }
}
