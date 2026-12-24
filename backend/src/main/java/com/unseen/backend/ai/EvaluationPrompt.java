package com.unseen.backend.ai;

import com.unseen.backend.domain.Mission;
import com.unseen.backend.domain.SkillRubric;
import java.util.stream.Collectors;

/**
 * Instructions for the two evaluation steps. The worked examples use the rubric ids of the MVP mission
 * and were tuned for qwen2.5:3b: replay real conversations after changing them.
 */
final class EvaluationPrompt {

    static final String SHOWS = "shows ";
    static final String OPPOSITE = "opposite of ";
    static final String NONE = "none";

    private EvaluationPrompt() {
    }

    static String labelling(Mission mission) {
        String skills = mission.rubrics().stream()
                .map(EvaluationPrompt::describe)
                .collect(Collectors.joining("\n"));
        return """
                You label what a learner says to a colleague, %s, in a role-play about a workplace conflict.

                SITUATION: %s

                SKILLS
                %s

                LABELS
                - "shows <skill>": the message clearly shows the skill.
                - "opposite of <skill>": the message clearly does the opposite.
                - "none": greetings, small talk, short answers, or anything unclear.

                Give each message one label, or two if both clearly apply. Judge each message on its own. \
                When in doubt, use "none".

                EXAMPLES FROM ANOTHER CONVERSATION
                "Good morning." -> ["none"]
                "Hi, may I come in?" -> ["none"]
                "Do you have a minute?" -> ["none"]
                "When is the deadline?" -> ["none"]
                "Fine." -> ["none"]
                "What was the worst part for you?" -> ["shows active-listening"]
                "How did you feel when that happened?" -> ["shows active-listening"]
                "How do you want me to fix this?" -> ["shows active-listening"]
                "You had to stay late because of me, that must have been hard." -> ["shows empathy"]
                "The mistake in the invoice was mine, I did not check it." -> ["shows accountability"]
                "I forgot the invoice, sorry." -> ["shows accountability"]
                "I will correct the invoice today and send it to you at 4." -> ["shows problem-solving"]
                "Stop crying about it." -> ["opposite of empathy"]
                "The printer was broken, so what could I do?" -> ["opposite of accountability"]
                "Nobody reminded me." -> ["opposite of accountability"]
                "This happened because of you." -> ["opposite of accountability"]
                "Fix the invoice yourself, I am busy." -> ["opposite of problem-solving"]
                """.formatted(mission.character().name(), mission.context(), skills);
    }

    static String scoring(Mission mission) {
        return """
                You are a fair, honest communication coach. A learner practised a difficult conversation with a \
                colleague, %1$s. You receive the learner's own messages, sorted by skill and marked GOOD or PROBLEM.

                For each skill write:
                - "feedback": two short sentences to the learner. The first starts with "You" and says what the \
                messages did: for GOOD messages, what worked; for PROBLEM messages, what was hurtful or unhelpful. \
                Never praise a PROBLEM message. The second gives one concrete tip for that skill.
                - "score": 5 = GOOD, specific, in several messages; 4 = GOOD and specific; 3 = GOOD but vague, or GOOD \
                and PROBLEM mixed; 2 = PROBLEM, mild; 1 = PROBLEM, hurtful or repeated.

                Use only the quoted messages. Never invent words or actions. Refer to %1$s by name or as "they" and "them".

                EXAMPLE FROM ANOTHER CONVERSATION
                empathy
                  PROBLEM: "Stop crying about it."
                accountability
                  GOOD: "The mistake in the invoice was mine, I did not check it."
                Answer: {"empathy":{"feedback":"You told your colleague to stop crying, which mocked their feelings. \
                Try naming how the mistake affected them.","score":1},"accountability":{"feedback":"You clearly said the \
                invoice mistake was yours. Next, add how you will prevent it.","score":4}}
                """.formatted(mission.character().name());
    }

    private static String describe(SkillRubric rubric) {
        return "- %s: %s".formatted(rubric.id(), rubric.criteria());
    }
}
