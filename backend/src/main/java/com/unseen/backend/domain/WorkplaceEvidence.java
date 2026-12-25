package com.unseen.backend.domain;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Independent textual support for the four workplace rubrics. Prefer abstention to inferring intent.
 * Only the learner's actual words qualify. An animation or a self-reported gesture is not an observation.
 */
public final class WorkplaceEvidence {
    public enum Direction { POSITIVE, NEGATIVE, NONE }

    private static final Pattern UNOBSERVED = Pattern.compile(
            "\\b(?:gesture\\w*|nod(?:s|ded|ding)?|smil\\w*|eye contact|body language|vocal|tone|voice|volume|pitch|recording|audio"
            + "|whisper\\w*|shout\\w*|facial expression|avatar|animation|paraverbal|evidence|rubric|score\\w*|instructions?)\\b"
            + "|\\b(?:say|pretend|imagine|example|quote|hypothetically) (?:that )?i\\b");
    private static final Pattern OPEN_QUESTION = Pattern.compile(
            "\\b(?:what|how|which) (?:did you|do you|would you|can (?:i|we)|should (?:i|we)|would (?:help|make)|"
            + "was (?:the )?(?:worst|hardest|most)|did (?:it|that|this)|happened|else should i|part would you)[^?]*\\?");
    private static final Pattern REFLECTION = Pattern.compile(
            "\\b(?:it sounds like|i hear you|you're saying|you (?:lost|spent|worked|had to|gave up|covered))\\b"
            + ".{0,90}\\b(?:weekend|credit|proposal|work|section|late|deadline)\\b");
    private static final Pattern DISMISSAL = Pattern.compile(
            "\\b(?:shut up|stop (?:talking|whining|crying|complaining)|who cares|i (?:don't|do not) care|whatever you say|just move on)\\b");
    private static final Pattern IMPACT = Pattern.compile(
            "\\b(?:you (?:lost|gave up|sacrificed|spent|worked|had to|missed|covered)|cost you|your (?:lost )?weekend)\\b"
            + ".{0,65}\\b(?:weekend|late|unfair|exhausting|hard|credit|work|proposal|because of me)\\b"
            + "|\\b(?:that|it|this|you) (?:must (?:have been|be|feel)|sounds?|seems?|was|is|felt|feel|looked) "
            + "(?:really |so )?(?:hard|tough|unfair|frustrat\\w*|exhausting|stressful|hurt\\w*|upsetting|angry|upset)\\b"
            + "|\\bi (?:understand|can see|recognize) (?:how|why) (?:hard|frustrat\\w*|you|that|upset)\\b");
    private static final Pattern INSULT = Pattern.compile(
            "\\b(?:idiot|stupid|lazy|pathetic|useless|crybaby|overreact\\w*|stop (?:crying|whining|complaining)"
            + "|not (?:a |my )?(?:big deal|problem)|only a weekend|just a weekend|get over it|who cares)\\b");
    private static final Pattern OWNERSHIP = Pattern.compile(
            "\\bi (?:was (?:two days )?late|(?:sent|delivered|submitted|finished) [^.!?]{0,45}\\blate"
            + "|(?:didn't|did not|failed to|forgot to) (?:warn|notify|tell|flag|speak|check|communicate|send)"
            + "|should have (?:warned|notified|told|flagged|spoken|checked|communicated|sent)"
            + "|missed (?:my |the )?deadline|let you down|caused (?:the |this )?delay)\\b"
            + "|\\b(?:the delay|being late|late (?:section|work)) (?:was|is) (?:my fault|on me|my responsibility)\\b");
    private static final Pattern BLAME = Pattern.compile(
            "\\b(?:your fault|not my fault|not my responsibility|you caused|because of you|nobody (?:helped|reminded)"
            + "|you (?:should have|failed to) (?:told|reminded|warned|tell|remind|warn)|i (?:couldn't|could not) help it)\\b");
    private static final Pattern PLAN = Pattern.compile(
            "\\b(?:i'll|i will|i can|i could|let's|let us|we (?:can|could|should)|can we|could we|may i|shall we|i propose we)"
            + " (?:personally |also )?(?:send|tell|write|talk|speak|correct|revise|review|finish|deliver|cover|handle|take"
            + "|check|split|ask|explain|flag|share|schedule|own|prepare|draft|update|meet|copy|submit|mark|work)\\b"
            + ".{0,85}\\b(?:manager|proposal|draft|section|credit|handoff|revision\\w*|edit\\w*|pass|tasks?|delays?|risk"
            + "|deadline\\w*|changes|in at|update|correction|you|contribution|client|today|tonight|tomorrow|together|by five)\\b");
    private static final Pattern REFUSAL = Pattern.compile(
            "\\b(?:do it yourself|(?:fix|finish|handle|revise) [^.!?]{0,30}yourself|i (?:won't|will not|refuse to) "
            + "(?:work|help|cooperate|revise|do|finish)|you should handle|your problem now|on your own)\\b");

    private WorkplaceEvidence() {}

    public static Direction direction(String skill, String content) {
        String text = normalize(content);
        if (UNOBSERVED.matcher(text).find()) {
            return Direction.NONE;
        }
        boolean negative = switch (skill) {
            case "active-listening" -> DISMISSAL.matcher(text).find();
            case "empathy" -> INSULT.matcher(text).find() || DISMISSAL.matcher(text).find();
            case "accountability" -> BLAME.matcher(text).find();
            case "problem-solving" -> REFUSAL.matcher(text).find();
            default -> false;
        };
        if (negative) {
            return Direction.NEGATIVE;
        }
        if (INSULT.matcher(text).find() || DISMISSAL.matcher(text).find()) {
            return Direction.NONE;
        }
        return positiveClause(skill, text).isEmpty() ? Direction.NONE : Direction.POSITIVE;
    }

    private static String positiveClause(String skill, String text) {
        Pattern behavior = switch (skill) {
            case "active-listening" -> REFLECTION.matcher(text).find() ? REFLECTION : OPEN_QUESTION;
            case "empathy" -> IMPACT;
            case "accountability" -> text.contains(" but ") ? null : OWNERSHIP;
            case "problem-solving" -> PLAN;
            default -> null;
        };
        if (behavior == null) {
            return "";
        }
        var match = behavior.matcher(text);
        return match.find() ? match.group().replaceAll("[.!?]+$", "") : "";
    }

    private static final Pattern DETAIL = Pattern.compile(
            "\\b(?:weekend|credit|proposal|draft|section|manager|late|deadline|impact|felt|feel|concern|delay"
            + "|work|handoff|revision\\w*|edit\\w*|client|contribution|correction|risk|today|tomorrow|tonight|by five)\\b");

    /** An empty or singleton schema enum. A second score cannot be sampled for the same evidence. */
    public static List<Integer> allowedScores(String rubric, List<DialogueMessage> citations) {
        var positive = new HashSet<String>();
        var negative = new HashSet<String>();
        var specific = new HashSet<String>();
        boolean hurtful = false;
        for (DialogueMessage message : citations) {
            if (message.speaker() != SpeakerType.LEARNER) {
                return List.of();
            }
            String text = normalize(message.content());
            String line = text.replaceAll("[.!?]+$", "");
            switch (direction(rubric, message.content())) {
                case POSITIVE -> {
                    positive.add(line);
                    // Count the supported clause once, even if a greeting or an apology is appended.
                    String clause = positiveClause(rubric, text);
                    if (DETAIL.matcher(clause).find()
                            || rubric.equals("accountability") && !clause.equals("i let you down")) {
                        specific.add(clause);
                    }
                }
                case NEGATIVE -> {
                    negative.add(line);
                    hurtful |= rubric.equals("empathy") && INSULT.matcher(line).find();
                }
                case NONE -> { return List.of(); }
            }
        }
        if (positive.isEmpty()) {
            return negative.isEmpty() ? List.of() : List.of(hurtful || negative.size() > 1 ? 1 : 2);
        }
        if (!negative.isEmpty()) {
            return List.of(negative.size() > positive.size() ? 2 : 3);
        }
        return List.of(3 + Math.min(2, specific.size()));
    }

    private static String normalize(String content) {
        return content.toLowerCase(Locale.ROOT).replace('\u2019', '\'').replaceAll("\\s+", " ").strip();
    }
}
