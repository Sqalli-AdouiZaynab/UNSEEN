package com.unseen.backend.controller;

import com.unseen.backend.ai.AiGatewayException;
import com.unseen.backend.ai.Reliability;
import com.unseen.backend.domain.SessionNotFinishedException;
import com.unseen.backend.domain.TurnNotAllowedException;
import com.unseen.backend.service.EvaluationFailedException;
import com.unseen.backend.service.SessionNotFoundException;
import com.unseen.backend.service.TurnInProgressException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class ApiExceptionHandler {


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
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
    }

    @ExceptionHandler
    ProblemDetail handle(AiGatewayException e) {
        if (e.reason() == Reliability.INSTRUCTION_ATTEMPT) {
            return ProblemDetail.forStatusAndDetail(HttpStatus.valueOf(422),
                    "Please address Alex about the proposal. No turn was recorded.");
        }
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
                "The character could not answer. Your message was not recorded; please try again.");
    }
}
