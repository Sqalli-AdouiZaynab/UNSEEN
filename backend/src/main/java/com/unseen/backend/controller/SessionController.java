package com.unseen.backend.controller;

import com.unseen.backend.dto.ReportResponse;
import com.unseen.backend.dto.SendMessageRequest;
import com.unseen.backend.dto.SessionResponse;
import com.unseen.backend.service.ReportService;
import com.unseen.backend.service.SimulationService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sessions")
class SessionController {

    private final SimulationService simulationService;
    private final ReportService reportService;

    SessionController(SimulationService simulationService, ReportService reportService) {
        this.simulationService = simulationService;
        this.reportService = reportService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SessionResponse createSession() {
        return simulationService.createSession();
    }

    @GetMapping("/{id}")
    SessionResponse getSession(@PathVariable UUID id) {
        return simulationService.getSession(id);
    }

    @PostMapping("/{id}/messages")
    SessionResponse sendMessage(@PathVariable UUID id, @Valid @RequestBody SendMessageRequest request) {
        return simulationService.sendMessage(id, request.content());
    }

    @GetMapping("/{id}/report")
    ReportResponse getReport(@PathVariable UUID id) {
        return reportService.getReport(id);
    }
}
