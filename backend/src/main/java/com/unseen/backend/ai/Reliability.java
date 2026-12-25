package com.unseen.backend.ai;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.LongAdder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Process-local counters. Diagnostics deliberately exclude model text, transcripts and exceptions. */
public enum Reliability {
    STRUCTURED_OUTPUT, MODEL_TIMEOUT, INVALID_EVIDENCE, UNSUPPORTED_LABEL, STATE_VALIDATION,
    UNGROUNDED_REPLY, INSTRUCTION_ATTEMPT, MODEL_UNAVAILABLE;

    private static final Logger log = LoggerFactory.getLogger(Reliability.class);
    private final LongAdder occurrences = new LongAdder();

    public long count() {
        return occurrences.sum();
    }

    public void record() {
        occurrences.increment();
        log.warn("AI safeguard category={} total={}", name(), count());
    }

    public static void failure(Throwable error) {
        Reliability reason = MODEL_UNAVAILABLE;
        for (Throwable t = error; t != null; t = t.getCause()) {
            if (t instanceof SocketTimeoutException || t instanceof HttpTimeoutException
                    || t instanceof TimeoutException) {
                MODEL_TIMEOUT.record();
                return;
            }
            if (t instanceof AiGatewayException gateway) {
                reason = gateway.reason();
            } else if (t instanceof IllegalArgumentException || t instanceof IllegalStateException) {
                reason = STATE_VALIDATION;
            }
        }
        reason.record();
    }
}
