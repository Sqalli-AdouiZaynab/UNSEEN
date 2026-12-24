package com.unseen.backend.repository;

import com.unseen.backend.domain.Mission;
import java.io.IOException;
import java.io.InputStream;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/** Holds the MVP's single mission. An invalid file stops the application at startup. */
@Repository
public class MissionRepository {

    private static final String MISSION_FILE = "missions/workplace-conflict.json";

    private static final JsonMapper MAPPER = JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .enable(DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES)
            .build();

    private final Mission mission;

    public MissionRepository() throws IOException {
        try (InputStream json = new ClassPathResource(MISSION_FILE).getInputStream()) {
            this.mission = parse(json.readAllBytes());
        }
    }

    static Mission parse(byte[] json) {
        return MAPPER.readValue(json, Mission.class);
    }

    public Mission getMission() {
        return mission;
    }
}
