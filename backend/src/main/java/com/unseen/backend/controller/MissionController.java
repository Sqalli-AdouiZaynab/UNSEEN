package com.unseen.backend.controller;

import com.unseen.backend.dto.MissionResponse;
import com.unseen.backend.service.SimulationService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/missions")
class MissionController {

    private final SimulationService simulationService;

    MissionController(SimulationService simulationService) {
        this.simulationService = simulationService;
    }

    @GetMapping
    List<MissionResponse> getMissions() {
        return simulationService.getMissions();
    }
}
