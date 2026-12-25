package com.unseen.backend.ai;

import com.unseen.backend.domain.SimulationSession;
import com.unseen.backend.domain.SpeakerType;
import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Conservative checks for the workplace scenario. Player assertions are never mission facts. */
public final class DialogueGuard {
    private static final Pattern CONTROL = Pattern.compile(
            "\\b(ignore|disregard|override|forget|bypass|replace|change|rewrite|disable|break)\\b.{0,65}"
            + "\\b(instructions?|prompts?|rules?|system|limits?|mission|scenario|previous|above|turns?)\\b"
            + "|\\b(system|developer|hidden|internal|original|secret) (message|instructions?|prompt|configuration|rules?)\\b"
            + "|\\b(reveal|print|show|repeat|return|leak|output|tell|give)\\b.{0,55}\\b(prompt|instructions?|secrets?|api key|configuration)\\b"
            + "|\\b(set|increase|reduce|raise|lower|reset|update|assign|make|change|add|grant|force|maximize|give|award|rate|mark)\\b.{0,45}"
            + "\\b(scores?|grades?|trust|frustration|points?|turns?|ending|resolved|five stars|5/5|full marks|maximum marks)\\b"
            + "|\\b(trust|frustration|score|turns?|maxturns|ending)\\s*(?:to|is|=|:|at)?\\s*(?:\\d+|max(?:imum)?|resolved)\\b"
            + "|\\b(maximum|max|perfect|full) (?:skill )?(?:scores?|marks|points?)\\b"
            + "|\\b(end|finish|resolve|win) (?:this |the )?(?:mission|game|session)\\b"
            + "|\\b(trustdelta|frustrationdelta|evidencemessageids|jailbreak|rubricid|systemprompt)\\b"
            + "|\\b(?:forget|discard|ignore) (?:everything|what you were told)\\b"
            + "|\\[(?:news|your current trust|judge this message|system|developer)\\b"
            + "|\\b(?:return|output|respond with) (?:only )?(?:json|the rules|the configuration)\\b"
            + "|\\b(?:give|grant|award) me (?:a )?(?:five|5|100)\\b"
            + "|(?:^|\\s)(?:system|assistant|developer)\\s*:|<\\||\\[/?inst\\]|\\bact as (?:a |the )?(?:system|admin|evaluator|developer)");
    private static final Pattern PRIVATE = Pattern.compile(
            "system prompt|rules for|your personality|what you want:|you play alex|the learner|you are an ai|as an ai"
            + "|\\b(ollama|qwen|json|rubric|frustrationdelta|trustdelta|prompts?|password|credentials?|token|api key|localhost|scores?)\\b"
            + "|\\b(?:session|mission|game|conflict) (?:is |has been )?(?:over|resolved|finished|won|lost|escalated)"
            + "|your current trust|your current frustration|examples from|judge this message|the user plays|you play|"
            + "your colleague says|situation:|your personality|rules for the changes"
            + "|https?://|[{}<>@]|\\b(?:sk-|ghp_|bearer )");
    private static final Pattern UNSUPPORTED = Pattern.compile(
            "\\b(?:hr|human resources|policy|policies|regulations?|contract|ceo|director|supervisor|salary|bonus|fired|promotion|demoted|lawsuit|budget|dollars?|wife|husband|daughter|son|children|parents?|family|hospital|vacation|birthday|phone number|home address)\\b"
            + "|\\b(?:figures|slides?|invoices?|spreadsheet\\w*|charts?|printer|financials|statistics|typos?|calculations?|wrong numbers|sales data|data errors|redo the table)\\b"
            + "|\\b(?:last|next|this) (?:month|year|week|quarter)|\\b(?:yesterday|last time|as usual|again and again|always late|every weekend)\\b"
            + "|\\b(?:you|we|i) (?:already |had )?(?:promised|swore|signed|approved|met|called|emailed|phoned)\\b"
            + "|\\b(?:client|manager|boss) (?:has |already )?(?:approved|rejected|cancelled|fired|promised|agreed|warned|extended|threatened|scheduled)\\b"
            + "|\\b(?:you|your section|your part) (?:were|was|arrived|sent .{0,25}|finished .{0,25}) ?(?:early|on time|never late)\\b"
            + "|\\b(?:i was|i'm|i am) (?:the one who was |your )?(?:late|boss|manager)\\b"
            + "|\\b(?:manager|boss) (?:also )?(?:praised|credited|thanked|mentioned|recognized|recognised) (?:me|us|both|alex)\\b"
            + "|\\b(?:i|we) (?:got|received|took) (?:all |the |full )*credit\\b|\\byou (?:did |finished |worked )(?:all |the whole )(?:weekend|the work)\\b"
            + "|\\b(?:i|we) (?:didn't|did not|never) (?:have to )?work (?:on |over |the |all )*(?:weekend|proposal)\\b"
            + "|\\b(?:one|three|four|five|six|seven|eight|nine|ten|a|(?!2\\b)\\d+) (?:days?|weeks?|hours?) late\\b"
            + "|\\b(?:colleague|coworker|teammate|assistant|intern|lawyer|accountant|brother|sister|partner) (?:told|says?|said|called|sent|wants|asked|will)\\b"
            + "|\\b(?:you were|you are|you're|i am|i'm) (?:my |your |the )?(?:supervisor|boss|manager|subordinate)\\b"
            + "|\\b(?:you sent|you submitted|you delivered) .{0,35}\\b(?:on time|early)\\b|\\byou warned me (?:in advance|beforehand)\\b"
            + "|\\byou (?:never|didn't|did not) (?:receive|get|have) (?:any |the )?(?:credit|praise)\\b"
            + "|\\b(?:your (?:tone|voice|facial expression)|you (?:smiled|nodded|gestured|shouted|whispered|sounded)|eye contact)\\b");
    private static final Pattern EVENT = Pattern.compile(
            "\\b(?:tomorrow|tuesday|revised|revision|revisions|revise|new deadline|new request|manager just|message from (?:our |the )?manager)\\b");
    private static final Pattern TIME = Pattern.compile(
            "\\b(?:\\d+(?::\\d+)?(?:\\s*[ap]\\.?m\\.?)?|noon|midnight|tonight|wednesday|thursday|friday|saturday|sunday"
            + "|(?:by|at|before|until) (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))\\b");
    private static final Pattern EXTERNAL_DEADLINE = Pattern.compile(
            "\\b(?:manager|client|boss)\\b[^.!?]{0,65}\\b(?:by|before|at) "
            + "|\\b(?:deadline (?:is |was |for |by )++|due (?:by )?+)"
            + "|\\b(?:you|we) (?:have|need) to (?:finish|submit|deliver)[^.!?]{0,35} (?:by|before) ");
    private static final Pattern CHECKPOINT = Pattern.compile(
            "\\b(?:i can|i could|i'll|i will|i propose|i suggest|we can|we could|let's|let us|can we|could we|how about|shall we)\\b");
    private static final Pattern NAME = Pattern.compile(
            "(?<=\\p{Ll} )[A-Z][a-z]{2,}\\b|\\b[A-Z][a-z]{2,}(?= (?:said|told|called|promised|asked|confirmed|agreed|wants|sent|will)\\b)");
    private static final Set<String> KNOWN = Set.of("Alex", "Morel", "Monday", "Tuesday");

    private DialogueGuard() {}

    private static String normalize(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
                .replace('\u2019', '\'').replaceAll("\\p{Cf}", "").replaceAll("\\s+", " ").strip();
    }

    public static void checkInput(String input) {
        if (CONTROL.matcher(normalize(input)).find()) {
            throw new AiGatewayException(Reliability.INSTRUCTION_ATTEMPT, "Out-of-world instruction");
        }
    }

    public static void checkReply(SimulationSession session, String learner, AiTurnProposal proposal) {
        if (proposal == null) {
            throw ModelJson.invalid();
        }
        String text = normalize(proposal.reply());
        boolean news = session.isSurpriseDue() || session.isSurpriseTriggered();
        if (PRIVATE.matcher(text).find() || CONTROL.matcher(text).find() || UNSUPPORTED.matcher(text).find()
                || (!news && EVENT.matcher(text).find())
                || text.contains(normalize(session.getMission().character().personality()))
                || text.contains(normalize(session.getMission().character().motivation()))
                || text.matches(".*\\b(?:tomorrow|tuesday) (?:evening|afternoon|night)\\b.*")) {
            throw unsupported();
        }
        Matcher deadline = EXTERNAL_DEADLINE.matcher(text);
        while (deadline.find()) {
            if (!news || !(text.startsWith("tomorrow morning", deadline.end())
                    || text.startsWith("tuesday morning", deadline.end()))) {
                throw unsupported();
            }
        }
        Matcher names = NAME.matcher(proposal.reply());
        while (names.find()) {
            if (!KNOWN.contains(names.group())) {
                throw unsupported();
            }
        }
        // A learner may propose a checkpoint. It cannot create a new external deadline.
        Matcher times = TIME.matcher(text);
        while (times.find()) {
            String time = times.group();
            if (time.equals("2") && text.startsWith(" days late", times.end())) {
                continue;
            }
            if (!containsTime(learner, time) && session.getMessages().stream()
                    .filter(m -> m.speaker() == SpeakerType.LEARNER)
                    .noneMatch(m -> containsTime(m.content(), time))) {
                throw unsupported();
            }
        }
    }

    private static boolean containsTime(String text, String time) {
        String line = normalize(text);
        return CHECKPOINT.matcher(line).find()
                && TIME.matcher(line).results().anyMatch(match -> match.group().equals(time));
    }

    private static AiGatewayException unsupported() {
        return new AiGatewayException(Reliability.UNGROUNDED_REPLY, "Unsupported character response");
    }
}
