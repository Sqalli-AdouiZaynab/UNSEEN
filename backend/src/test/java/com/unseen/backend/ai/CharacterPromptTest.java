package com.unseen.backend.ai;

import static org.assertj.core.api.Assertions.assertThat;

import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.repository.MissionRepository;
import java.io.IOException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.MessageType;

class CharacterPromptTest {

    @Test
    void containsTheMissionTheHistoryAndTheCurrentState() throws IOException {
        Mission mission = new MissionRepository().getMission();
        SimulationSession session = new SimulationSession(mission);
        session.start();
        session.recordTurn("I was late.", "Yes, you were.", 1, -1);

        List<Message> prompt = CharacterPrompt.build(session, "Use {braces} freely");

        assertThat(prompt).extracting(Message::getMessageType).containsExactly(
                MessageType.SYSTEM, MessageType.ASSISTANT, MessageType.USER, MessageType.ASSISTANT, MessageType.USER);
        assertThat(prompt.getFirst().getText()).contains(
                mission.context(), mission.character().personality(), mission.character().motivation());
        assertThat(prompt.getLast().getText()).contains("trust: 3/5", "frustration: 2/5", "Use {braces} freely");
    }

    @Test
    void announcesTheSurpriseEventAtTurnFourAndRemembersItAfterwards() throws IOException {
        Mission mission = new MissionRepository().getMission();
        String event = mission.surpriseEvent().description();
        SimulationSession session = new SimulationSession(mission);
        session.start();

        for (int turn = 1; turn <= 8; turn++) {
            String prompt = CharacterPrompt.build(session, "a").getLast().getText();
            assertThat(prompt.contains(event)).as("event in turn %d", turn).isEqualTo(turn >= 4);
            assertThat(prompt.contains("happens right now")).as("news in turn %d", turn).isEqualTo(turn == 4);
            session.recordTurn("a", "b", 0, 0);
        }
    }
}
