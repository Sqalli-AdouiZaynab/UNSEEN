package com.unseen.backend.ai;

public class AiGatewayException extends RuntimeException {
    private final Reliability reason;

    public AiGatewayException(String message) {
        this(Reliability.STRUCTURED_OUTPUT, message);
    }

    public AiGatewayException(Reliability reason, String message) {
        super(message);
        this.reason = reason;
    }

    public AiGatewayException(String message, Throwable cause) {
        super(message, cause);
        this.reason = Reliability.MODEL_UNAVAILABLE;
    }

    public Reliability reason() {
        return reason;
    }
}
