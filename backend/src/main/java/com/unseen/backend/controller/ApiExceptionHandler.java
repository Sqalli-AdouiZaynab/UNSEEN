package com.unseen.backend.controller;

import com.unseen.backend.ai.AiGatewayException;
import com.unseen.backend.domain.SessionNotFinishedException;
import com.unseen.backend.domain.TurnNotAllowedException;
import com.unseen.backend.service.EvaluationFailedException;
import com.unseen.backend.service.SessionNotFoundException;
import com.unseen.backend.service.TurnInProgressException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler
    ProblemDetail handle(SessionNotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler({
        TurnInProgressException.class, TurnNotAllowedException.class, SessionNotFinishedException.class
    })
    ProblemDetail handleConflict(RuntimeException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler
    ProblemDetail handle(EvaluationFailedException e) {
        log.warn("Evaluation failed", e);
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
    }

    @ExceptionHandler
    ProblemDetail handle(AiGatewayException e) {
        log.warn("AI turn failed", e);
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
                "The character could not answer. Your message was not recorded; please try again.");
    }
}
