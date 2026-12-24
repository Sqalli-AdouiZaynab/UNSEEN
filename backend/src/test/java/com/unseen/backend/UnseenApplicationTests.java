package com.unseen.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = "unseen.ai.warm-up=false")
class UnseenApplicationTests {

    /** The application must start even when Ollama is not running. */
    @Test
    void contextLoads() {
    }
}
