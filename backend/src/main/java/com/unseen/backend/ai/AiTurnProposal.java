package com.unseen.backend.ai;

/** What the model suggests for one turn. An invalid proposal cannot be constructed. */
public record AiTurnProposal(String reply, Integer trustDelta, Integer frustrationDelta) {

    public AiTurnProposal {
        if (reply == null || reply.isBlank() || reply.length() > 600 || reply.chars().anyMatch(Character::isISOControl)) {
            throw new AiGatewayException("The model returned an empty reply");
        }
        reply = reply.strip();
        requireDelta(trustDelta, "trustDelta");
        requireDelta(frustrationDelta, "frustrationDelta");
        if (trustDelta * frustrationDelta > 0) {
            throw new AiGatewayException(Reliability.STATE_VALIDATION, "Conflicting meter directions");
        }
    }

    private static void requireDelta(Integer delta, String name) {
        if (delta == null || delta < -1 || delta > 1) {
            throw new AiGatewayException(delta == null ? Reliability.STRUCTURED_OUTPUT : Reliability.STATE_VALIDATION,
                    "Missing or invalid " + name);
        }
    }
}
